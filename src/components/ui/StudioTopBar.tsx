import React from 'react';
import { StudioFullscreen } from './StudioFullscreen';

export interface StudioTopBarProps {
  left: React.ReactNode;
  center?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
  testId?: string;
}

export function StudioTopBar({
  left,
  center,
  right,
  className = '',
  testId,
}: StudioTopBarProps) {
  return (
    <header
      data-testid={testId}
      onPointerDown={(e) => e.stopPropagation()}
      className={`studio-topbar min-h-[48px] sm:h-[48px] shrink-0 px-2.5 sm:px-4 bg-[var(--velum-surface)] border-b border-[var(--velum-border)] flex xl:grid xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center justify-between gap-2 xl:gap-3 relative z-40 select-none overflow-x-auto xl:overflow-visible no-scrollbar ${className}`}
    >
      <div className="suite-file flex items-center gap-1.5 min-w-0 shrink overflow-hidden">
        {left}
      </div>
      {center ? (
        <div className="suite-modes hidden lg:flex items-center justify-center shrink-0">
          {center}
        </div>
      ) : (
        <div className="hidden xl:block" aria-hidden="true" />
      )}
      <div className="suite-actions flex items-center justify-end gap-1.5 shrink-0 xl:min-w-0">
        <StudioFullscreen />
        {right}
      </div>
    </header>
  );
}
