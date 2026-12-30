import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface InspectorSectionProps {
  title: string;
  defaultOpen?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Calm Figma UI3 collapsible inspector section separated by hairline divider (zero nested cards).
 */
export function InspectorSection({
  title,
  defaultOpen = true,
  action,
  children,
  className = '',
}: InspectorSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={`border-t border-[var(--velum-border)] pt-2.5 pb-2 space-y-2 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--velum-ink)] tracking-[0.01em] hover:text-[var(--velum-accent-brand)] transition-colors cursor-pointer"
        >
          {open ? (
            <ChevronDown size={12} className="text-[var(--velum-ink-muted)]" />
          ) : (
            <ChevronRight size={12} className="text-[var(--velum-ink-muted)]" />
          )}
          <span>{title}</span>
        </button>
        {action && <div className="flex items-center gap-1 shrink-0">{action}</div>}
      </div>
      {open && <div className="space-y-2">{children}</div>}
    </section>
  );
}
