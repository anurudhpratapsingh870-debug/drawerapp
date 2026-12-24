import * as React from 'react';
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import { cn } from '../../utils/cn';

export const ToggleGroup = React.forwardRef<
  React.ComponentRef<typeof ToggleGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Root>
>(({ className, ...props }, ref) => (
  <ToggleGroupPrimitive.Root
    ref={ref}
    className={cn(
      'inline-flex items-center gap-0.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-0.5',
      className
    )}
    {...props}
  />
));
ToggleGroup.displayName = ToggleGroupPrimitive.Root.displayName;

export const ToggleGroupItem = React.forwardRef<
  React.ComponentRef<typeof ToggleGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item>
>(({ className, ...props }, ref) => (
  <ToggleGroupPrimitive.Item
    ref={ref}
    className={cn(
      'inline-flex h-7 min-w-7 items-center justify-center gap-1.5 rounded-[6px] px-2 text-[12.5px] font-medium cursor-pointer select-none',
      'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-subtle)]',
      'transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
      'data-[state=on]:bg-[var(--velum-accent-brand-soft)] data-[state=on]:text-[var(--velum-accent-brand)] data-[state=on]:font-semibold',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]',
      'disabled:pointer-events-none disabled:text-[var(--velum-ink-muted)]',
      className
    )}
    {...props}
  />
));
ToggleGroupItem.displayName = ToggleGroupPrimitive.Item.displayName;
