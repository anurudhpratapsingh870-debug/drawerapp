import React from 'react';

export interface AssetCardProps {
  thumbnail: React.ReactNode;
  title: string;
  meta?: string;
  selected?: boolean;
  draggable?: boolean;
  testId?: string;
  menu?: React.ReactNode;
  onClick?: () => void;
  onDragStart?: (e: React.DragEvent<HTMLButtonElement>) => void;
  className?: string;
}

/**
 * Unified AssetCard primitive for diagrams, reusable blocks, frames, and media.
 * Enforces consistent thumbnail surface, truncation, selected accent-soft tint, and keyboard focus.
 */
export function AssetCard({
  thumbnail,
  title,
  meta,
  selected = false,
  draggable = false,
  testId,
  menu,
  onClick,
  onDragStart,
  className = '',
}: AssetCardProps) {
  return (
    <div
      className={`group/asset relative rounded-[8px] border transition-colors ${
        selected
          ? 'bg-[var(--accent-soft,var(--velum-accent-brand-soft))] border-[var(--accent,var(--velum-accent-brand))]'
          : 'bg-[var(--bg-subtle,var(--velum-surface-muted))]/65 border-[var(--line,var(--velum-border))] hover:bg-[var(--bg-field,var(--velum-surface-hover))] hover:border-[var(--line-control,var(--velum-border-strong))]'
      } ${className}`}
    >
      <button
        type="button"
        data-testid={testId}
        draggable={draggable}
        onDragStart={onDragStart}
        onClick={onClick}
        aria-pressed={selected || undefined}
        className="w-full p-2 text-left flex flex-col gap-1.5 rounded-[7px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-text,var(--velum-accent-brand))] focus-visible:outline-offset-[-2px]"
      >
        <div className="w-full aspect-[16/10] rounded-[6px] bg-[var(--bg-panel,var(--velum-surface))] border border-[var(--line,var(--velum-border))] overflow-hidden flex items-center justify-center p-1.5">
          {thumbnail}
        </div>
        <div className="min-w-0 pr-5">
          <div className="text-[11.5px] font-medium text-[var(--text-1,var(--velum-ink))] truncate">
            {title}
          </div>
          {meta && (
            <div className="text-[11px] text-[var(--text-3,var(--velum-ink-muted))] tabular-nums truncate">
              {meta}
            </div>
          )}
        </div>
      </button>
      {menu && (
        <div className="absolute top-1.5 right-1.5 opacity-0 group-hover/asset:opacity-100 group-focus-within/asset:opacity-100 focus-within:opacity-100 transition-opacity">
          {menu}
        </div>
      )}
    </div>
  );
}
