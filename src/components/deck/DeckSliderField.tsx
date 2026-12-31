import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Slider } from '../ui';
import { ScrubbableNumberField } from './controls/ScrubbableNumberField';

export interface DeckSliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  formatValue?: (v: number) => string;
  showCenterTick?: boolean;
  onChange: (value: number) => void;
  onCommitStart?: () => void;
  ariaLabel?: string;
}

/**
 * Production Linear/Figma-style slider field backed by Radix Slider + inline flat scrubbable readout.
 * Labels never truncate; double-click label to reset to `defaultValue`.
 */
export function DeckSliderField({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue,
  unit = '',
  showCenterTick = false,
  onChange,
  onCommitStart,
  ariaLabel,
}: DeckSliderFieldProps) {
  const clamped = Math.max(min, Math.min(max, value));
  const isModified = defaultValue !== undefined && Math.abs(clamped - defaultValue) > 0.0001;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-1.5 text-[11px]">
        <button
          type="button"
          title={defaultValue !== undefined ? 'Double-click to reset' : undefined}
          onDoubleClick={() => {
            if (defaultValue !== undefined) {
              onCommitStart?.();
              onChange(defaultValue);
            }
          }}
          className="text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-default font-medium whitespace-nowrap shrink-0"
        >
          <span>{label}</span>
          {isModified && (
            <RotateCcw
              aria-label={`Reset ${label}`}
              className="w-2.5 h-2.5 opacity-60 hover:opacity-100 cursor-pointer shrink-0"
              strokeWidth={1.6}
              onClick={(e) => {
                e.stopPropagation();
                onCommitStart?.();
                onChange(defaultValue!);
              }}
            />
          )}
        </button>
        <div className="w-[70px] shrink-0">
          <ScrubbableNumberField
            label=""
            value={clamped}
            min={min}
            max={max}
            step={step}
            unit={unit}
            ariaLabel={ariaLabel || label}
            onCommitStart={onCommitStart}
            onChange={onChange}
            className="!h-[22px] !px-1 !gap-0.5 !rounded-[5px] !bg-transparent hover:!bg-[var(--velum-surface-muted)]/75 focus-within:!bg-[var(--velum-surface)] [&_span:first-child]:hidden [&_input]:text-right [&_input]:text-[11px]"
          />
        </div>
      </div>
      <div className="relative px-[6px]">
        {showCenterTick && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1.5px] h-2 rounded-full bg-[var(--velum-border-strong)] z-0"
          />
        )}
        <Slider
          aria-label={ariaLabel || label}
          value={[clamped]}
          min={min}
          max={max}
          step={step}
          onPointerDown={() => onCommitStart?.()}
          onValueChange={([next]) => {
            if (typeof next === 'number') onChange(next);
          }}
        />
      </div>
    </div>
  );
}
