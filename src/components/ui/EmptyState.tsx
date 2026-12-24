import * as React from 'react';
import { cn } from '../../utils/cn';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ReactNode;
  actionSlot?: React.ReactNode;
  secondaryActionSlot?: React.ReactNode;
  testId?: string;
  className?: string;
  compact?: boolean;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon,
  actionSlot,
  secondaryActionSlot,
  testId,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      data-testid={testId}
      className={cn(
        'w-full rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-center flex flex-col items-center justify-center',
        compact ? 'px-5 py-8 gap-3' : 'px-6 py-12 gap-4',
        className
      )}
    >
      {icon && (
        <div
          aria-hidden="true"
          className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] text-[var(--velum-ink-secondary)]"
        >
          {icon}
        </div>
      )}
      <div className="max-w-md space-y-1.5 min-w-0">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)]">
          {title}
        </h3>
        <p className="text-[13px] leading-5 text-[var(--velum-ink-secondary)]">
          {description}
        </p>
      </div>
      {(actionSlot || (actionLabel && onAction) || secondaryActionSlot) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {actionSlot ??
            (actionLabel && onAction && (
              <Button variant="primary" size="md" onClick={onAction}>
                {actionIcon}
                <span>{actionLabel}</span>
              </Button>
            ))}
          {secondaryActionSlot}
        </div>
      )}
    </div>
  );
}
