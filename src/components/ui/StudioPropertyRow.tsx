import React from 'react';

export interface StudioPropertyRowProps {
  label: string;
  children: React.ReactNode;
  alignTop?: boolean;
  className?: string;
}

export function StudioPropertyRow({
  label,
  children,
  alignTop = false,
  className = '',
}: StudioPropertyRowProps) {
  return (
    <div
      className={`grid grid-cols-[100px_minmax(0,1fr)] gap-2 min-h-[30px] px-1 rounded-[6px] transition-colors ${
        alignTop ? 'items-start py-1' : 'items-center'
      } ${className}`}
    >
      <span
        className={`text-[11.5px] font-medium text-[var(--velum-ink-muted)] truncate select-none ${
          alignTop ? 'pt-1' : ''
        }`}
      >
        {label}
      </span>
      <div className="min-w-0 flex items-center gap-1.5 text-[12.5px] text-[var(--velum-ink)]">
        {children}
      </div>
    </div>
  );
}
