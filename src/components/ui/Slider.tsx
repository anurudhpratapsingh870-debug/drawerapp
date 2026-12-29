import * as React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { cn } from '../../utils/cn';

export const Slider = React.forwardRef<
  React.ComponentRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn(
      'group/slider relative flex w-full touch-none select-none items-center h-5 cursor-pointer',
      className
    )}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-[4px] w-full grow overflow-hidden rounded-full bg-[var(--velum-border-strong)]/70 transition-[height] duration-100 group-hover/slider:h-[5px]">
      <SliderPrimitive.Range className="absolute h-full rounded-full bg-[var(--velum-accent-brand)]" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb
      className={cn(
        'block size-[14px] rounded-full border-[1.5px] border-[var(--velum-accent-brand)] bg-[var(--velum-surface)]',
        'shadow-[0_1px_3px_rgba(15,23,42,0.18),0_0_0_1px_rgba(255,255,255,0.65)_inset]',
        'transition-[transform,box-shadow] duration-100 ease-out',
        'hover:scale-110 hover:shadow-[0_1px_4px_rgba(15,23,42,0.22),0_0_0_4px_var(--velum-accent-brand-soft)]',
        'active:scale-105 active:shadow-[0_1px_3px_rgba(15,23,42,0.24),0_0_0_5px_var(--velum-accent-brand-soft)]',
        'focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--velum-accent-brand-soft)]',
        'disabled:pointer-events-none disabled:border-[var(--velum-border)] disabled:bg-[var(--velum-surface-muted)]'
      )}
    />
  </SliderPrimitive.Root>
));
Slider.displayName = SliderPrimitive.Root.displayName;
