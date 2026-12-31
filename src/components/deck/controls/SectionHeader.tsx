import React from 'react';

export interface SectionHeaderProps {
  icon?: React.ReactNode;
  title: string;
  count?: number;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Single consistent section heading primitive for Deck drawers and inspectors.
 */
export function SectionHeader({
  icon,
  title,
  count,
  action,
  className = '',
}: SectionHeaderProps) {
  return (
    <div className={`flex items-center justify-between gap-2 min-w-0 ${className}`}>
      <div className="flex items-center gap-1.5 min-w-0">
        {icon && (
          <span className="shrink-0 text-[var(--text-3,var(--velum-ink-muted))] inline-flex items-center" aria-hidden="true">
            {icon}
          </span>
        )}
        <h3 className="text-[12px] font-semibold text-[var(--text-1,var(--velum-ink))] truncate">
          {title}
        </h3>
        {typeof count === 'number' && (
          <span className="text-[11px] font-medium tabular-nums text-[var(--text-3,var(--velum-ink-muted))] shrink-0">
            {count}
          </span>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
