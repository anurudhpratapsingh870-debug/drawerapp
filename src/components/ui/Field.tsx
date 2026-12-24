import * as React from 'react';
import { cn } from '../../utils/cn';

interface FieldContextValue {
  inputId: string;
  describedBy?: string;
  invalid: boolean;
}

const FieldContext = React.createContext<FieldContextValue | null>(null);

export function useFieldContext() {
  return React.useContext(FieldContext);
}

export interface FieldProps {
  id?: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  required?: boolean;
  className?: string;
  labelClassName?: string;
  children: React.ReactNode;
}

export function Field({
  id,
  label,
  hint,
  error,
  required = false,
  className,
  labelClassName,
  children,
}: FieldProps) {
  const generatedId = React.useId();
  const inputId = id || generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
  const invalid = Boolean(error);

  const contextValue = React.useMemo<FieldContextValue>(
    () => ({ inputId, describedBy, invalid }),
    [inputId, describedBy, invalid]
  );

  return (
    <FieldContext.Provider value={contextValue}>
      <div className={cn('flex flex-col gap-1.5 min-w-0', className)}>
        <label
          htmlFor={inputId}
          className={cn(
            'text-[12.5px] font-medium leading-4 text-[var(--velum-ink)] flex items-center gap-1 select-none',
            labelClassName
          )}
        >
          <span>{label}</span>
          {required && (
            <span className="text-[var(--velum-danger)]" aria-hidden="true">
              *
            </span>
          )}
        </label>

        {children}

        {error && (
          <p
            id={errorId}
            role="alert"
            className="text-[12px] leading-4 text-[var(--velum-danger)] font-medium"
          >
            {error}
          </p>
        )}

        {hint && !error && (
          <p
            id={hintId}
            className="text-[12px] leading-4 text-[var(--velum-ink-muted)]"
          >
            {hint}
          </p>
        )}
      </div>
    </FieldContext.Provider>
  );
}
