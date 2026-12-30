import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Slider } from '../ui';

export interface DeckSliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  formatValue?: (v: number) => string;
  onChange: (value: number) => void;
  onCommitStart?: () => void;
  ariaLabel?: string;
}

/**
 * Production Canva/Figma-style slider field backed by Radix Slider.
 * Double-click the label or value readout to reset to `defaultValue`.
 */
export function DeckSliderField({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue,
  unit = '',
  formatValue,
  onChange,
  onCommitStart,
  ariaLabel,
}: DeckSliderFieldProps) {
  const clamped = Math.max(min, Math.min(max, value));
  const isModified = defaultValue !== undefined && Math.abs(clamped - defaultValue) > 0.0001;
  const display = formatValue ? formatValue(clamped) : `${Number.isInteger(step) ? Math.round(clamped) : clamped.toFixed(2)}${unit}`;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11.5px]">
        <button
          type="button"
          title={defaultValue !== undefined ? 'Double-click to reset' : undefined}
          onDoubleClick={() => {
            if (defaultValue !== undefined) {
              onCommitStart?.();
              onChange(defaultValue);
            }
          }}
          className="text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-default"
        >
          <span>{label}</span>
          {isModified && (
            <RotateCcw
              className="w-2.5 h-2.5 opacity-60 hover:opacity-100 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onCommitStart?.();
                onChange(defaultValue!);
              }}
            />
          )}
        </button>
        <span
          title={defaultValue !== undefined ? 'Double-click to reset' : undefined}
          onDoubleClick={() => {
            if (defaultValue !== undefined) {
              onCommitStart?.();
              onChange(defaultValue);
            }
          }}
          className="tabular-nums font-medium text-[var(--velum-ink)] text-[11px] bg-[var(--velum-surface-muted)]/80 px-1.5 py-0.5 rounded-[6px] min-w-[40px] text-center"
        >
          {display}
        </span>
      </div>
      <div className="px-[7px]">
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
