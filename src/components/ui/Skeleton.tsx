import * as React from 'react';
import { cn } from '../../utils/cn';

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('oc-skel-bar rounded-[8px]', className)}
      {...props}
    />
  );
}

export function SkeletonCardGrid({
  count = 6,
  columnsClass = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  className,
}: {
  count?: number;
  columnsClass?: string;
  className?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading items"
      className={cn('grid gap-4', columnsClass, className)}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-3"
        >
          <Skeleton className="h-28 w-full rounded-[8px]" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-3/4 rounded-[6px]" />
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3 w-1/3 rounded-[6px]" />
              <Skeleton className="h-3 w-14 rounded-[6px]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonTableRows({
  rows = 5,
  columns = 4,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading table rows"
      className={cn(
        'w-full overflow-hidden rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] divide-y divide-[var(--velum-border)]',
        className
      )}
    >
      <div className="h-9 bg-[var(--velum-surface-subtle)] px-4 flex items-center gap-4">
        {Array.from({ length: columns }).map((_, c) => (
          <Skeleton key={c} className={cn('h-3 rounded-[4px]', c === 0 ? 'w-40' : 'w-20 flex-1 max-w-[120px]')} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="h-12 px-4 flex items-center gap-4">
          {Array.from({ length: columns }).map((_, c) => (
            <Skeleton
              key={c}
              className={cn(
                'h-3.5 rounded-[6px]',
                c === 0 ? 'w-48 flex-1 max-w-[260px]' : 'w-16 sm:w-24'
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonDetail({ className }: { className?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading details"
      className={cn('space-y-5', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2 min-w-0 flex-1">
          <Skeleton className="h-6 w-56 max-w-full rounded-[6px]" />
          <Skeleton className="h-4 w-80 max-w-full rounded-[6px]" />
        </div>
        <Skeleton className="h-9 w-28 rounded-[8px]" />
      </div>
      <div className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-5 space-y-3">
        <Skeleton className="h-4 w-40 rounded-[6px]" />
        <Skeleton className="h-24 w-full rounded-[8px]" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24 rounded-[8px]" />
          <Skeleton className="h-8 w-24 rounded-[8px]" />
        </div>
      </div>
    </div>
  );
}
