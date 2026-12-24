import * as React from 'react';
import { Skeleton, SkeletonCardGrid } from './Skeleton';

/**
 * Layout-matched Suspense fallback for /app/* workspace routes.
 * Mirrors the exact 236px sidebar + 48px topbar + content column geometry
 * so switching lazy routes produces zero white flash and minimal CLS.
 */
export function WorkspacePageSkeleton({ label = 'Workspace' }: { label?: string }) {
  return (
    <div
      data-testid="studio-suspense-fallback"
      role="status"
      aria-busy="true"
      aria-label={`Loading ${label}`}
      className="min-h-screen w-full flex bg-[var(--velum-bg)] text-[var(--velum-ink)] calque-view-enter"
    >
      {/* Left rail silhouette (desktop) */}
      <aside
        aria-hidden="true"
        className="hidden md:flex w-[236px] shrink-0 flex-col border-r border-[var(--velum-border)] bg-[var(--velum-surface)] p-3 gap-3"
      >
        <div className="flex items-center gap-2.5 px-1 py-1">
          <Skeleton className="size-7 rounded-[7px] shrink-0" />
          <div className="space-y-1.5 flex-1 min-w-0">
            <Skeleton className="h-3.5 w-24 rounded-[5px]" />
            <Skeleton className="h-2.5 w-16 rounded-[4px]" />
          </div>
        </div>
        <div className="space-y-1.5 pt-1">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-2.5 px-2 py-1.5">
              <Skeleton className="size-4.5 rounded-[5px] shrink-0" />
              <Skeleton className="h-3.5 flex-1 max-w-[132px] rounded-[5px]" />
            </div>
          ))}
        </div>
        <div className="pt-3 space-y-1.5 border-t border-[var(--velum-border)]">
          <Skeleton className="h-2.5 w-14 mx-2 rounded-[4px]" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-2.5 px-2 py-1.5">
              <Skeleton className="size-4 rounded-[4px] shrink-0" />
              <Skeleton className="h-3.5 flex-1 max-w-[140px] rounded-[5px]" />
            </div>
          ))}
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          aria-hidden="true"
          className="h-12 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] px-4 flex items-center justify-between gap-3 shrink-0"
        >
          <Skeleton className="h-4 w-36 rounded-[5px]" />
          <Skeleton className="hidden sm:block h-8 w-64 rounded-[8px]" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-16 rounded-[8px]" />
            <Skeleton className="h-8 w-8 rounded-[8px]" />
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Skeleton className="h-7 w-40 rounded-[7px]" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-24 rounded-[8px]" />
              <Skeleton className="h-8 w-24 rounded-[8px]" />
            </div>
          </div>
          <div className="flex items-center gap-3 border-b border-[var(--velum-border)] pb-3 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-5 w-16 rounded-[5px] shrink-0" />
            ))}
          </div>
          <SkeletonCardGrid count={6} />
        </main>
      </div>
    </div>
  );
}

/**
 * Layout-matched Suspense fallback for full-screen studio canvases.
 * Mirrors the 44px topbar + whisper-quiet canvas + floating bottom dock.
 */
export function StudioCanvasSkeleton({ label = 'Studio' }: { label?: string }) {
  return (
    <div
      data-testid="studio-suspense-fallback"
      role="status"
      aria-busy="true"
      aria-label={`Loading ${label}`}
      className="fixed inset-0 flex flex-col bg-[var(--velum-bg)] text-[var(--velum-ink)] calque-view-enter"
    >
      <header
        aria-hidden="true"
        className="h-11 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] px-3 flex items-center justify-between gap-3 shrink-0"
      >
        <div className="flex items-center gap-2.5">
          <Skeleton className="size-6 rounded-[6px]" />
          <Skeleton className="h-4 w-36 rounded-[5px]" />
        </div>
        <Skeleton className="hidden sm:block h-7 w-48 rounded-[8px]" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-16 rounded-[7px]" />
          <Skeleton className="h-7 w-16 rounded-[7px]" />
        </div>
      </header>

      <div
        aria-hidden="true"
        className="flex-1 relative flex items-center justify-center overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(color-mix(in srgb, var(--velum-border-strong) 45%, transparent) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        <div className="flex flex-col items-center gap-3 px-6 py-4 rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface)]/92 shadow-[var(--shadow-l2)]">
          <div className="size-5 rounded-full border-2 border-[var(--velum-border-strong)] border-t-[var(--velum-accent-brand)] animate-spin motion-reduce:animate-none" />
          <span className="text-[12.5px] font-medium text-[var(--velum-ink-secondary)]">
            Opening {label}…
          </span>
        </div>

        {/* Floating bottom dock silhouette */}
        <div className="hidden sm:flex absolute bottom-3 left-1/2 -translate-x-1/2 h-12 px-2.5 items-center gap-2 rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface)]/94 shadow-[var(--shadow-l2)]">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="size-7 rounded-[8px]" />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Lightweight airy Suspense fallback for marketing / landing pages.
 */
export function LandingPageSkeleton({ label = 'Calque' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={`Loading ${label}`}
      className="min-h-[70vh] max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-10 calque-view-enter"
    >
      <div className="max-w-2xl mx-auto space-y-4 flex flex-col items-center">
        <Skeleton className="h-5 w-32 rounded-full" />
        <Skeleton className="h-12 w-full max-w-xl rounded-[10px]" />
        <Skeleton className="h-5 w-3/4 rounded-[6px]" />
        <div className="flex gap-3 pt-2">
          <Skeleton className="h-10 w-32 rounded-[9px]" />
          <Skeleton className="h-10 w-28 rounded-[9px]" />
        </div>
      </div>
      <Skeleton className="h-[340px] sm:h-[420px] w-full rounded-[20px]" />
    </div>
  );
}
