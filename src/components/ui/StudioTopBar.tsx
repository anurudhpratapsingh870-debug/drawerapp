import React from 'react';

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
      className={`h-[48px] shrink-0 px-3.5 sm:px-4 bg-[var(--velum-surface-elevated)] backdrop-blur-md border-b border-[var(--velum-border)] flex items-center justify-between gap-3 relative z-40 select-none ${className}`}
    >
      <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">{left}</div>
      {center && (
        <div className="hidden lg:flex items-center justify-center shrink-0">{center}</div>
      )}
      <div className="flex items-center justify-end gap-1.5 shrink-0">{right}</div>
    </header>
  );
}
