import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../utils/cn';

/**
 * Adapted from ReUI's free open-source Alert primitive (`@reui/alert`).
 * Uses hairline borders and Calque semantic status tokens in Light and Dark mode.
 */
const alertVariants = cva(
  [
    'relative w-full text-[12.5px] border has-[>svg]:grid-cols-[16px_1fr] grid-cols-[0_1fr] grid gap-y-0.5 items-center [&>svg:not([class*=size-])]:size-4',
    'has-[>[data-slot=alert-title]+[data-slot=alert-description]]:[&_[data-slot=alert-action]]:sm:row-end-3',
    'has-[>[data-slot=alert-title]+[data-slot=alert-description]]:items-start',
    'has-[>[data-slot=alert-title]+[data-slot=alert-description]]:[&_svg]:translate-y-0.5',
    'rounded-[10px] px-3 py-2.5 has-[>svg]:gap-x-2.5',
  ],
  {
    variants: {
      variant: {
        default:
          'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)]',
        destructive:
          'border-[color-mix(in_srgb,var(--velum-danger)_32%,transparent)] bg-[var(--velum-danger-soft)] text-[var(--velum-ink)] [&>svg]:text-[var(--velum-danger)]',
        info:
          'border-[color-mix(in_srgb,var(--velum-accent-brand)_26%,transparent)] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-ink)] [&>svg]:text-[var(--velum-accent-brand)]',
        success:
          'border-[color-mix(in_srgb,var(--velum-success)_30%,transparent)] bg-[var(--velum-success-soft)] text-[var(--velum-ink)] [&>svg]:text-[var(--velum-success)]',
        warning:
          'border-[color-mix(in_srgb,var(--velum-warning)_32%,transparent)] bg-[var(--velum-warning-soft)] text-[var(--velum-ink)] [&>svg]:text-[var(--velum-warning)]',
        invert:
          'border-[#111827] bg-[#111827] text-white dark:border-[#f4f4f5] dark:bg-[#f4f4f5] dark:text-[#111827] [&_[data-slot=alert-description]]:opacity-80',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        'col-start-2 line-clamp-1 min-h-4 font-semibold tracking-[-0.01em] text-[var(--velum-ink)]',
        className
      )}
      {...props}
    />
  );
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'text-[var(--velum-ink-secondary)] col-start-2 grid justify-items-start gap-1 text-[12px] leading-snug [&_p]:leading-relaxed',
        className
      )}
      {...props}
    />
  );
}

function AlertAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-action"
      className={cn(
        'flex gap-1.5 max-sm:col-start-2 max-sm:mt-2 max-sm:justify-start sm:col-start-3 sm:row-start-1 sm:justify-end sm:self-center',
        className
      )}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, AlertAction, alertVariants };
