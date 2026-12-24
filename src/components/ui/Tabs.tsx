import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '../../utils/cn';

export const Tabs = TabsPrimitive.Root;

export interface TabsListProps
  extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> {
  variant?: 'underline' | 'pill';
}

const TabsVariantContext = React.createContext<'underline' | 'pill'>('underline');

export const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  TabsListProps
>(({ className, variant = 'underline', children, ...props }, ref) => (
  <TabsVariantContext.Provider value={variant}>
    <TabsPrimitive.List
      ref={ref}
      className={cn(
        variant === 'underline'
          ? 'flex flex-wrap items-center gap-x-4 gap-y-0.5 border-b border-[var(--velum-border)]'
          : 'inline-flex flex-wrap items-center gap-1 rounded-[10px] bg-[var(--velum-segment-track)] p-1',
        className
      )}
      {...props}
    >
      {children}
    </TabsPrimitive.List>
  </TabsVariantContext.Provider>
));
TabsList.displayName = TabsPrimitive.List.displayName;

export const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, children, ...props }, ref) => {
  const variant = React.useContext(TabsVariantContext);
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer select-none',
        'transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]',
        'disabled:pointer-events-none disabled:text-[var(--velum-ink-muted)]',
        variant === 'underline'
          ? [
              'relative h-10 px-1 text-[13px] font-medium rounded-t-[4px]',
              'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]',
              'data-[state=active]:text-[var(--velum-ink)] data-[state=active]:font-semibold',
              'after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-transparent data-[state=active]:after:bg-[var(--velum-ink)]',
            ]
          : [
              'h-8 px-3 rounded-[7px] text-[12.5px] font-medium',
              'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]',
              'data-[state=active]:bg-[var(--velum-segment-active)] data-[state=active]:text-[var(--velum-segment-active-ink)] data-[state=active]:shadow-[var(--velum-shadow-sm)] data-[state=active]:font-semibold',
            ],
        className
      )}
      {...props}
    >
      {children}
    </TabsPrimitive.Trigger>
  );
});
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

export const TabsContent = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)] rounded-[8px]',
      className
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;
