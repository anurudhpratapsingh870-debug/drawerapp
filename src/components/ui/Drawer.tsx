import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

export const Drawer = DialogPrimitive.Root;
export const DrawerTrigger = DialogPrimitive.Trigger;
export const DrawerPortal = DialogPrimitive.Portal;
export const DrawerClose = DialogPrimitive.Close;

export const DrawerOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-[60] bg-[var(--overlay-scrim)] backdrop-blur-[2px] oc-command-overlay',
      className
    )}
    {...props}
  />
));
DrawerOverlay.displayName = 'DrawerOverlay';

export interface DrawerContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  side?: 'right' | 'left' | 'bottom';
  hideCloseButton?: boolean;
}

const DRAWER_SIDE_CLASS: Record<NonNullable<DrawerContentProps['side']>, string> = {
  right:
    'inset-y-0 right-0 h-full w-full sm:max-w-[400px] border-l rounded-none sm:rounded-l-[12px]',
  left:
    'inset-y-0 left-0 h-full w-[min(86vw,320px)] border-r rounded-none sm:rounded-r-[12px]',
  bottom:
    'inset-x-0 bottom-0 w-full max-h-[85vh] border-t rounded-t-[12px]',
};

export const DrawerContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  DrawerContentProps
>(({ className, children, side = 'right', hideCloseButton = false, ...props }, ref) => {
  const reducedMotion = useReducedMotion();
  const initialOffset =
    side === 'right' ? { x: 18, y: 0 } : side === 'left' ? { x: -18, y: 0 } : { x: 0, y: 18 };
  return (
    <DrawerPortal>
      <DrawerOverlay />
      <DialogPrimitive.Content
        ref={ref}
        onPointerDown={(e) => e.stopPropagation()}
        className={cn(
          'fixed z-[61] flex flex-col overflow-hidden',
          'bg-[var(--velum-surface)] text-[var(--velum-ink)] border-[var(--velum-border)] shadow-[var(--shadow-l2)]',
          'focus:outline-none',
          DRAWER_SIDE_CLASS[side],
          className
        )}
        {...props}
      >
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, ...initialOffset }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 460, damping: 38, mass: 0.72 }
          }
          className="relative flex flex-col flex-1 min-h-0"
        >
          {children}
      {!hideCloseButton && (
        <DialogPrimitive.Close
          aria-label="Close drawer"
          className={cn(
            'absolute right-3 top-3 inline-flex items-center justify-center rounded-[8px]',
            'h-8 w-8 min-h-[36px] min-w-[36px] sm:min-h-[32px] sm:min-w-[32px]',
            'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]',
            'transition-colors duration-150 cursor-pointer',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]'
          )}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </DialogPrimitive.Close>
      )}
        </motion.div>
      </DialogPrimitive.Content>
    </DrawerPortal>
  );
});
DrawerContent.displayName = 'DrawerContent';

export function DrawerHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1 border-b border-[var(--velum-border)] px-5 py-4 pr-12 shrink-0',
        className
      )}
      {...props}
    />
  );
}

export const DrawerTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      'text-[15px] font-semibold leading-6 tracking-[-0.01em] text-[var(--velum-ink)]',
      className
    )}
    {...props}
  />
));
DrawerTitle.displayName = 'DrawerTitle';

export const DrawerDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-[12.5px] leading-5 text-[var(--velum-ink-secondary)]', className)}
    {...props}
  />
));
DrawerDescription.displayName = 'DrawerDescription';

export function DrawerBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex-1 min-h-0 overflow-y-auto velum-thin-scroll px-5 py-4', className)}
      {...props}
    />
  );
}

export function DrawerFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-end gap-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] px-5 py-3 shrink-0',
        className
      )}
      {...props}
    />
  );
}
