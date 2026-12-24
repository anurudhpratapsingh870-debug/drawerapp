import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../utils/cn';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11.5px] font-medium leading-4 whitespace-nowrap tabular-nums',
  {
    variants: {
      variant: {
        neutral:
          'border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]',
        accent:
          'border-[color-mix(in_srgb,var(--velum-accent-brand)_24%,transparent)] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]',
        success:
          'border-[color-mix(in_srgb,var(--velum-success)_26%,transparent)] bg-[var(--velum-success-soft)] text-[var(--velum-success)]',
        warning:
          'border-[color-mix(in_srgb,var(--velum-warning)_28%,transparent)] bg-[var(--velum-warning-soft)] text-[var(--velum-warning)]',
        danger:
          'border-[color-mix(in_srgb,var(--velum-danger)_28%,transparent)] bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]',
        mono:
          'border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] text-[var(--velum-ink-secondary)] font-mono-tabular text-[11px]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
