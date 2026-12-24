import * as React from 'react';
import { cn } from '../../utils/cn';
import { useFieldContext } from './Field';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, id, invalid, 'aria-describedby': ariaDescribedBy, 'aria-invalid': ariaInvalid, ...props }, ref) => {
    const field = useFieldContext();
    const resolvedId = id ?? field?.inputId;
    const resolvedDescribedBy = ariaDescribedBy ?? field?.describedBy;
    const isInvalid = Boolean(invalid || ariaInvalid === true || ariaInvalid === 'true' || field?.invalid);

    return (
      <textarea
        ref={ref}
        id={resolvedId}
        aria-describedby={resolvedDescribedBy}
        aria-invalid={isInvalid ? 'true' : undefined}
        className={cn(
          'w-full rounded-[8px] border bg-[var(--velum-surface)] px-3 py-2 text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)]',
          'min-h-[88px] leading-relaxed',
          'transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] focus-visible:border-[var(--velum-accent-brand)]',
          'disabled:cursor-not-allowed disabled:bg-[var(--velum-surface-muted)] disabled:text-[var(--velum-ink-muted)] disabled:border-[var(--velum-border)]',
          isInvalid
            ? 'border-[var(--velum-danger)] focus-visible:ring-[var(--velum-danger-soft)] focus-visible:border-[var(--velum-danger)]'
            : 'border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)]',
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';
