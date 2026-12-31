import React, { useEffect, useRef, useState } from 'react';
import { formatNumber } from '../../../utils/deckFormat';

export interface ScrubbableNumberFieldProps {
  label: React.ReactNode;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  precision?: number;
  ariaLabel: string;
  testId?: string;
  disabled?: boolean;
  className?: string;
  onChange: (next: number) => void;
  onCommitStart?: () => void;
}

/**
 * Figma UI3-style compact numeric field with a horizontal-scrubbable label (`ew-resize`).
 * - Drag label horizontally to scrub (`Shift` = 10x, `Alt` = 0.1x)
 * - ArrowUp / ArrowDown step values (`Shift` = 10x)
 * - Enter commits, Escape reverts cleanly
 */
export function ScrubbableNumberField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  precision,
  ariaLabel,
  testId,
  disabled = false,
  className = '',
  onChange,
  onCommitStart,
}: ScrubbableNumberFieldProps) {
  const decimals = precision ?? (Number.isInteger(step) ? 0 : Math.min(2, String(step).split('.')[1]?.length || 1));
  const formatVal = (v: number) => formatNumber(v, decimals);
  const [draft, setDraft] = useState(() => formatVal(value));
  const [focused, setFocused] = useState(false);
  const startRef = useRef<{ x: number; v: number } | null>(null);

  useEffect(() => {
    if (!focused) setDraft(formatVal(value));
  }, [value, focused, decimals]);

  const clamp = (n: number) => {
    let out = n;
    if (min !== undefined) out = Math.max(min, out);
    if (max !== undefined) out = Math.min(max, out);
    const rounded = decimals === 0 ? Math.round(out) : Number(out.toFixed(decimals));
    return rounded === 0 ? 0 : rounded;
  };

  const commitText = (raw: string) => {
    const parsed = Number(raw.replace(/[^0-9.\-]/g, ''));
    if (Number.isFinite(parsed)) {
      const next = clamp(parsed);
      onChange(next);
      setDraft(formatVal(next));
    } else {
      setDraft(formatVal(value));
    }
  };

  const handleLabelPointerDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (disabled) return;
    e.preventDefault();
    onCommitStart?.();
    startRef.current = { x: e.clientX, v: value };
    const onMove = (ev: PointerEvent) => {
      if (!startRef.current) return;
      const dx = ev.clientX - startRef.current.x;
      const mult = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1;
      const next = clamp(startRef.current.v + dx * step * mult);
      onChange(next);
      setDraft(formatVal(next));
    };
    const onUp = () => {
      startRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'ew-resize';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      className={`group flex items-center h-[26px] rounded-[6px] bg-transparent hover:bg-[var(--velum-surface-muted)]/65 border border-transparent hover:border-[var(--velum-border)] focus-within:bg-[var(--velum-surface)] focus-within:border-[var(--velum-accent-brand)] transition-colors px-1.5 gap-1.5 min-w-0 ${disabled ? 'opacity-50 pointer-events-none' : ''} ${className}`}
    >
      <span
        onPointerDown={handleLabelPointerDown}
        title="Drag horizontally to scrub (Shift = 10×)"
        className="shrink-0 text-[11px] font-medium text-[var(--velum-ink-muted)] group-hover:text-[var(--velum-ink-secondary)] select-none cursor-ew-resize inline-flex items-center justify-center min-w-[12px]"
      >
        {label}
      </span>
      <input
        type="text"
        inputMode="decimal"
        data-testid={testId}
        aria-label={ariaLabel}
        value={draft}
        disabled={disabled}
        onFocus={(e) => {
          setFocused(true);
          onCommitStart?.();
          e.currentTarget.select();
        }}
        onBlur={() => {
          setFocused(false);
          commitText(draft);
        }}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commitText(draft);
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(formatVal(value));
            e.currentTarget.blur();
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const dir = e.key === 'ArrowUp' ? 1 : -1;
            const mult = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
            const next = clamp(value + dir * step * mult);
            onChange(next);
            setDraft(formatVal(next));
          }
        }}
        className="flex-1 min-w-0 bg-transparent text-[12px] font-medium tabular-nums text-[var(--velum-ink)] focus:outline-none"
      />
      {unit && (
        <span className="shrink-0 text-[11px] text-[var(--velum-ink-muted)] select-none">
          {unit}
        </span>
      )}
    </div>
  );
}
