import * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check, Minus } from 'lucide-react';
import { cn } from '../../utils/cn';

export const Checkbox = React.forwardRef<
  React.ComponentRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      'peer inline-flex size-4 shrink-0 items-center justify-center rounded-[5px] border',
      'border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-on-accent-brand)]',
      'transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer',
      'hover:border-[var(--velum-accent-brand)]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--velum-surface)]',
      'data-[state=checked]:border-[var(--velum-accent-brand)] data-[state=checked]:bg-[var(--velum-accent-brand)]',
      'data-[state=indeterminate]:border-[var(--velum-accent-brand)] data-[state=indeterminate]:bg-[var(--velum-accent-brand)]',
      'disabled:cursor-not-allowed disabled:border-[var(--velum-border)] disabled:bg-[var(--velum-surface-muted)] disabled:text-[var(--velum-ink-muted)]',
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
      {props.checked === 'indeterminate' ? (
        <Minus className="size-3" strokeWidth={2.6} aria-hidden="true" />
      ) : (
        <Check className="size-3" strokeWidth={2.8} aria-hidden="true" />
      )}
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;
