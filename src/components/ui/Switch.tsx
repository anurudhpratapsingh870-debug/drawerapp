import * as React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '../../utils/cn';

export const Switch = React.forwardRef<
  React.ComponentRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent p-0.5',
      'bg-[var(--velum-border-strong)] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
      'data-[state=checked]:bg-[var(--velum-accent-brand)]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--velum-surface)]',
      'disabled:cursor-not-allowed disabled:bg-[var(--velum-surface-muted)]',
      className
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb
      className={cn(
        'pointer-events-none block size-4 rounded-full bg-[var(--velum-surface)] shadow-[var(--velum-shadow-sm)]',
        'transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
        'data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0'
      )}
    />
  </SwitchPrimitive.Root>
));
Switch.displayName = SwitchPrimitive.Root.displayName;
