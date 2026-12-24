import * as React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  secondarySlot?: React.ReactNode;
  testId?: string;
  className?: string;
  compact?: boolean;
}

export function ErrorState({
  title = 'Unable to load this section',
  message,
  onRetry,
  retryLabel = 'Retry',
  retrying = false,
  secondarySlot,
  testId,
  className,
  compact = false,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      data-testid={testId}
      className={cn(
        'w-full rounded-[12px] border border-[color-mix(in_srgb,var(--velum-danger)_28%,transparent)] bg-[var(--velum-surface)]',
        compact ? 'p-4' : 'p-5 sm:p-6',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div
            aria-hidden="true"
            className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]"
          >
            <AlertCircle className="h-4 w-4" />
          </div>
          <div className="min-w-0 space-y-1">
            <h3 className="text-[14px] font-semibold leading-5 text-[var(--velum-ink)]">
              {title}
            </h3>
            <p className="text-[13px] leading-5 text-[var(--velum-ink-secondary)] break-words">
              {message}
            </p>
          </div>
        </div>

        {(onRetry || secondarySlot) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onRetry && (
              <Button
                variant="secondary"
                size="sm"
                loading={retrying}
                onClick={onRetry}
              >
                {!retrying && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{retryLabel}</span>
              </Button>
            )}
            {secondarySlot}
          </div>
        )}
      </div>
    </div>
  );
}
