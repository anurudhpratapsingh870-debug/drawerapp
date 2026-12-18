import React from 'react';

export interface StudioSegmentOption<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  shortcut?: string;
  badge?: string | number;
  badgeTone?: 'neutral' | 'warning' | 'danger';
  testId?: string;
}

export interface StudioSegmentedControlProps<T extends string = string> {
  options: StudioSegmentOption<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function StudioSegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  className = '',
}: StudioSegmentedControlProps<T>) {
  return (
    <nav
      aria-label={ariaLabel}
      role="tablist"
      className={`inline-flex items-center gap-0.5 p-0.5 rounded-[7px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)] shrink-0 ${
        size === 'sm' ? 'h-[26px]' : 'h-[28px]'
      } ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        const badgeColor =
          opt.badgeTone === 'danger'
            ? 'text-[var(--velum-danger)]'
            : opt.badgeTone === 'warning'
            ? 'text-[var(--velum-brass)]'
            : 'text-[var(--velum-ink-muted)]';

        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-pressed={active}
            data-active={active ? 'true' : 'false'}
            data-testid={opt.testId}
            title={opt.shortcut ? `${opt.label} (${opt.shortcut})` : opt.label}
            onClick={() => onChange(opt.id)}
            className={`relative inline-flex items-center justify-center gap-1.5 rounded-[5px] font-medium tracking-[-0.01em] whitespace-nowrap cursor-pointer select-none transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] ${
              size === 'sm' ? 'h-[20px] px-2 text-[11.5px]' : 'h-[22px] px-2.5 text-[12px]'
            } ${
              active
                ? 'bg-[var(--velum-segment-active)] text-[var(--velum-segment-active-ink)] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06),0_0_0_1px_var(--velum-border)]'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <span>{opt.label}</span>
            {opt.badge !== undefined && opt.badge !== 0 && opt.badge !== '' && (
              <span className={`font-mono text-[10px] font-semibold tabular-nums ${badgeColor}`}>
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
