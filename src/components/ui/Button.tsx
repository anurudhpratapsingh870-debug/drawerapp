import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0',
    'rounded-[8px] font-medium tracking-[-0.01em] select-none cursor-pointer',
    'transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none motion-reduce:active:scale-100',
    'active:scale-[0.985]',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--velum-bg)]',
    'disabled:pointer-events-none disabled:cursor-not-allowed',
  ].join(' '),
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] border border-transparent shadow-[var(--velum-shadow-sm)] disabled:bg-[var(--velum-surface-muted)] disabled:text-[var(--velum-ink-muted)] disabled:border-[var(--velum-border)] disabled:shadow-none',
        secondary:
          'bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] border border-[var(--velum-border-strong)] shadow-[var(--velum-shadow-xs)] disabled:bg-[var(--velum-surface-subtle)] disabled:text-[var(--velum-ink-muted)] disabled:border-[var(--velum-border)]',
        ghost:
          'bg-transparent hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] border border-transparent disabled:text-[var(--velum-ink-muted)]',
        subtle:
          'bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface-hover)] text-[var(--velum-ink)] border border-[var(--velum-border)] disabled:bg-[var(--velum-surface-subtle)] disabled:text-[var(--velum-ink-muted)]',
        danger:
          'bg-[var(--velum-danger-soft)] hover:bg-[var(--velum-danger)] hover:text-[var(--velum-on-accent-brand)] text-[var(--velum-danger)] border border-[color-mix(in_srgb,var(--velum-danger)_28%,transparent)] disabled:bg-[var(--velum-surface-muted)] disabled:text-[var(--velum-ink-muted)] disabled:border-[var(--velum-border)]',
      },
      size: {
        xs: 'h-7 px-2.5 text-[12px] rounded-[6px] gap-1.5',
        sm: 'h-8 px-3 text-[12.5px] rounded-[8px] gap-1.5',
        md: 'h-9 min-h-[44px] sm:min-h-[36px] px-3.5 text-[13px] rounded-[8px] gap-2',
        lg: 'h-10 min-h-[44px] px-4 text-[14px] rounded-[8px] gap-2',
        icon: 'h-9 w-9 min-h-[44px] min-w-[44px] sm:h-8 sm:w-8 sm:min-h-[32px] sm:min-w-[32px] p-0 rounded-[8px]',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      disabled,
      type = 'button',
      children,
      ...props
    },
    ref
  ) => {
    if (asChild) {
      return (
        <Slot
          ref={ref}
          aria-busy={loading ? 'true' : undefined}
          className={cn(buttonVariants({ variant, size }), className)}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        disabled={Boolean(disabled || loading)}
        aria-busy={loading ? 'true' : undefined}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
