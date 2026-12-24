import * as React from 'react';
import { cn } from '../../utils/cn';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  wrapperClassName?: string;
}

export const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, wrapperClassName, ...props }, ref) => (
    <div
      className={cn(
        'w-full overflow-x-auto velum-thin-scroll rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)]',
        wrapperClassName
      )}
    >
      <table
        ref={ref}
        className={cn('w-full border-collapse text-left text-[13px] text-[var(--velum-ink)]', className)}
        {...props}
      />
    </div>
  )
);
Table.displayName = 'Table';

export const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn(
      'border-b border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--velum-ink-muted)]',
      className
    )}
    {...props}
  />
));
TableHeader.displayName = 'TableHeader';

export const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody
    ref={ref}
    className={cn('divide-y divide-[var(--velum-border)]', className)}
    {...props}
  />
));
TableBody.displayName = 'TableBody';

export const TableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tfoot
    ref={ref}
    className={cn(
      'border-t border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] font-medium text-[var(--velum-ink)]',
      className
    )}
    {...props}
  />
));
TableFooter.displayName = 'TableFooter';

export const TableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => (
  <tr
    ref={ref}
    className={cn(
      'group transition-colors duration-100 ease-[cubic-bezier(0.23,1,0.32,1)]',
      'hover:bg-[var(--velum-surface-muted)]/60 focus-within:bg-[var(--velum-surface-muted)]/60',
      'data-[state=selected]:bg-[var(--velum-accent-brand-soft)]',
      className
    )}
    {...props}
  />
));
TableRow.displayName = 'TableRow';

export interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export const TableHead = React.forwardRef<HTMLTableCellElement, TableHeadProps>(
  ({ className, numeric = false, ...props }, ref) => (
    <th
      ref={ref}
      className={cn(
        'h-9 px-3.5 align-middle font-semibold whitespace-nowrap select-none',
        numeric ? 'text-right tabular-nums' : 'text-left',
        className
      )}
      {...props}
    />
  )
);
TableHead.displayName = 'TableHead';

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export const TableCell = React.forwardRef<HTMLTableCellElement, TableCellProps>(
  ({ className, numeric = false, ...props }, ref) => (
    <td
      ref={ref}
      className={cn(
        'px-3.5 py-2.5 min-h-[44px] align-middle text-[var(--velum-ink)]',
        numeric ? 'text-right font-mono-tabular tabular-nums whitespace-nowrap' : 'tabular-nums',
        className
      )}
      {...props}
    />
  )
);
TableCell.displayName = 'TableCell';

export const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption
    ref={ref}
    className={cn('px-3.5 py-2 text-[12px] text-[var(--velum-ink-muted)] text-left', className)}
    {...props}
  />
));
TableCaption.displayName = 'TableCaption';
