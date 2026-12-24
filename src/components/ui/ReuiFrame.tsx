import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../utils/cn';

/**
 * Adapted from ReUI's free open-source Frame primitive (`@reui/frame`).
 * Maps concentric container chrome directly to Calque semantic tokens so
 * outer trays and inner white/elevated panels stay crisp in Light and Dark mode.
 */
const frameVariants = cva(
  [
    'relative flex flex-col bg-[var(--velum-surface-muted)]/60 gap-(--frame-gap) px-(--frame-px) py-(--frame-py) rounded-(--frame-radius)',
    '[--frame-radius:14px]',
    '[--frame-gap:3px] [--frame-px:3px] [--frame-py:3px] [--frame-panel-header-gap:2px] [--frame-panel-footer-gap:4px]',
    '[--frame-panel-bg:var(--velum-surface)] [--frame-panel-border-color:var(--velum-border)] [--frame-border-color:var(--velum-border)]',
    '[--frame-panel-radius:calc(var(--frame-radius)-var(--frame-px)-1px)]',
  ],
  {
    variants: {
      variant: {
        default: 'border border-[var(--frame-border-color)] bg-clip-padding',
        inverse:
          '[--frame-panel-bg:var(--velum-surface-subtle)] border border-[var(--frame-border-color)] bg-[var(--velum-surface)] bg-clip-padding',
        ghost:
          'bg-transparent [--frame-panel-radius:calc(var(--frame-radius)-var(--frame-px))]',
      },
      spacing: {
        xs: '[--frame-panel-px:8px] [--frame-panel-py:8px] [--frame-panel-header-px:8px] [--frame-panel-header-py:4px] [--frame-panel-footer-px:8px] [--frame-panel-footer-py:4px]',
        sm: '[--frame-panel-px:12px] [--frame-panel-py:12px] [--frame-panel-header-px:12px] [--frame-panel-header-py:8px] [--frame-panel-footer-px:12px] [--frame-panel-footer-py:8px]',
        default:
          '[--frame-panel-px:16px] [--frame-panel-py:16px] [--frame-panel-header-px:16px] [--frame-panel-header-py:10px] [--frame-panel-footer-px:16px] [--frame-panel-footer-py:10px]',
        lg: '[--frame-panel-px:20px] [--frame-panel-py:20px] [--frame-panel-header-px:20px] [--frame-panel-header-py:12px] [--frame-panel-footer-px:20px] [--frame-panel-footer-py:12px]',
      },
      stacked: {
        true: [
          'gap-0',
          '[&>[data-slot=frame-panel]:not(:last-child)]:rounded-b-none',
          '[&>[data-slot=frame-panel]+[data-slot=frame-panel]]:rounded-t-none',
          '[&>[data-slot=frame-panel]+[data-slot=frame-panel]]:border-t-0',
        ],
        false: 'gap-1',
      },
      dense: {
        true: 'p-0 gap-0 border-[var(--frame-border-color)] [--frame-panel-radius:var(--frame-radius)] [&_[data-slot=frame-panel]]:-mx-px [&_[data-slot=frame-panel]:last-child]:-mb-px',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      spacing: 'default',
      stacked: false,
      dense: false,
    },
  }
);

function Frame({
  className,
  variant,
  spacing,
  stacked,
  dense,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof frameVariants>) {
  return (
    <div
      className={cn(
        frameVariants({ variant, spacing, stacked, dense }),
        className
      )}
      data-slot="frame"
      data-spacing={spacing}
      {...props}
    />
  );
}

function FramePanel({
  className,
  fit,
  ...props
}: React.ComponentProps<'div'> & { fit?: boolean }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[var(--frame-panel-radius)] border border-[var(--frame-panel-border-color)] bg-[var(--frame-panel-bg)] bg-clip-padding shadow-[var(--shadow-l1)]',
        !fit && 'grow',
        'px-[var(--frame-panel-px)] py-[var(--frame-panel-py)]',
        className
      )}
      data-slot="frame-panel"
      {...props}
    />
  );
}

function FrameHeader({ className, ...props }: React.ComponentProps<'header'>) {
  return (
    <header
      className={cn(
        'flex flex-col gap-[var(--frame-panel-header-gap)] px-[var(--frame-panel-header-px)] py-[var(--frame-panel-header-py)]',
        className
      )}
      data-slot="frame-panel-header"
      {...props}
    />
  );
}

function FrameTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn('text-[13px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)]', className)}
      data-slot="frame-panel-title"
      {...props}
    />
  );
}

function FrameDescription({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn('text-[12px] leading-snug text-[var(--velum-ink-muted)]', className)}
      data-slot="frame-panel-description"
      {...props}
    />
  );
}

function FrameFooter({ className, ...props }: React.ComponentProps<'footer'>) {
  return (
    <footer
      className={cn(
        'flex flex-col gap-[var(--frame-panel-footer-gap)] px-[var(--frame-panel-footer-px)] py-[var(--frame-panel-footer-py)]',
        className
      )}
      data-slot="frame-panel-footer"
      {...props}
    />
  );
}

export {
  Frame,
  FramePanel,
  FrameHeader,
  FrameTitle,
  FrameDescription,
  FrameFooter,
  frameVariants,
};
