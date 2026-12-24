import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../utils/cn';

export interface MotionTabOption<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  testId?: string;
}

export interface MotionSegmentedTabsProps<T extends string = string> {
  options: ReadonlyArray<MotionTabOption<T>>;
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel: string;
  variant?: 'pill' | 'underline';
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Shared ClickUp/Linear-grade animated segmented tab bar powered by motion/react `layoutId`.
 * Preserves full WAI-ARIA `role="tab"` + `aria-selected` semantics (no aria-pressed)
 * and gracefully disables springs under prefers-reduced-motion.
 */
export function MotionSegmentedTabs<T extends string = string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  variant = 'pill',
  size = 'sm',
  className,
}: MotionSegmentedTabsProps<T>) {
  const reduced = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center select-none',
        variant === 'pill'
          ? 'rounded-[9px] bg-[var(--velum-surface-muted)] p-0.5 gap-0.5'
          : 'border-b border-[var(--velum-border)] gap-4',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            data-testid={opt.testId}
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              'relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer',
              'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]',
              variant === 'pill'
                ? cn(
                    'rounded-[7px]',
                    size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-8 px-3 text-[12.5px]',
                    active
                      ? 'text-[var(--velum-ink)] font-semibold'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-medium'
                  )
                : cn(
                    'pb-2 pt-1 text-[12.5px]',
                    active
                      ? 'text-[var(--velum-ink)] font-semibold'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-medium'
                  )
            )}
          >
            {active && variant === 'pill' && (
              <motion.span
                layoutId={layoutId}
                aria-hidden="true"
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 480, damping: 36, mass: 0.7 }
                }
                className="absolute inset-0 rounded-[7px] bg-[var(--velum-surface)] shadow-[0_1px_2px_rgba(16,24,40,0.08)] border border-[var(--velum-border)]/70"
              />
            )}
            {active && variant === 'underline' && (
              <motion.span
                layoutId={layoutId}
                aria-hidden="true"
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 520, damping: 38, mass: 0.65 }
                }
                className="absolute left-0 right-0 -bottom-px h-[2px] rounded-full bg-[var(--velum-ink)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
              {opt.badge !== undefined && (
                <span className="text-[11px] font-medium tabular-nums text-[var(--velum-ink-muted)]">
                  {opt.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
