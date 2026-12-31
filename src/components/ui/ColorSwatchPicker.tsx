import React, { useMemo, useState } from 'react';
import { Pipette, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';

const QUICK_PALETTE = [
  '#181A1F', '#4B5563', '#9CA3AF', '#E5E7EB', '#FAF6EE', '#FFFFFF',
  '#3B4BE0', '#6366F1', '#0EA5E9', '#14B8A6', '#16A34A', '#84CC16',
  '#F59E0B', '#EA5216', '#EF4444', '#EC4899', '#A855F7', '#78350F',
  '#EEF2FC', '#E0F2FE', '#DCFCE7', '#FFF0BC', '#FDF1EE', '#FAF4FF',
];

export interface ColorSwatchPickerProps {
  value: string;
  onChange: (hex: string) => void;
  ariaLabel?: string;
  'aria-label'?: string;
  allowClear?: boolean;
  onClear?: () => void;
  documentColors?: string[];
  compact?: boolean;
  showHexText?: boolean;
  swatchPreview?: React.ReactNode;
  testId?: string;
}

/**
 * Shared Calque swatch, hex, document-palette, and custom spectrum color picker.
 * Reused across Deck, Frame, and all precision studios.
 */
export function ColorSwatchPicker({
  value,
  onChange,
  ariaLabel,
  'aria-label': ariaLabelAttr,
  allowClear = false,
  onClear,
  documentColors = [],
  compact = false,
  showHexText = true,
  swatchPreview,
  testId,
}: ColorSwatchPickerProps) {
  const resolvedAriaLabel = ariaLabelAttr || ariaLabel || 'Select color';
  const [open, setOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState('');

  const normalized =
    value && /^#[0-9a-f]{3,6}$/i.test(value)
      ? value.toUpperCase()
      : value === 'transparent'
        ? ''
        : '#181A1F';

  const docPalette = useMemo(
    () =>
      Array.from(
        new Set(
          documentColors
            .map((c) => c?.trim().toUpperCase())
            .filter((c): c is string => Boolean(c && /^#[0-9A-F]{6}$/.test(c)))
        )
      ).slice(0, 8),
    [documentColors]
  );

  const commitHex = (raw: string) => {
    const clean = raw.replace(/[^0-9a-f]/gi, '').slice(0, 6);
    setHexDraft(clean.toUpperCase());
    if (clean.length === 6) onChange(`#${clean.toUpperCase()}`);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setHexDraft(normalized.replace('#', ''));
      }}
    >
      <PopoverTrigger asChild>
        {compact ? (
          <button
            type="button"
            data-testid={testId}
            aria-label={resolvedAriaLabel}
            title={resolvedAriaLabel}
            className="h-7 w-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent-brand)] flex items-center justify-center p-0.5 cursor-pointer shrink-0 transition-colors"
          >
            {swatchPreview || (
              <span
                className="w-full h-full rounded-[4px]"
                style={{
                  boxShadow: 'inset 0 0 0 1px var(--swatch-ring, rgb(0 0 0 / 0.14))',
                  background:
                    value === 'transparent' || !value
                      ? 'linear-gradient(135deg, #fff 45%, #ef4444 45%, #ef4444 55%, #fff 55%)'
                      : normalized,
                }}
              />
            )}
          </button>
        ) : (
          <button
            type="button"
            data-testid={testId}
            aria-label={resolvedAriaLabel}
            className="h-8 w-full px-2 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] flex items-center gap-2 text-left cursor-pointer transition-colors"
          >
            <span
              className="w-4 h-4 rounded-[4px] shrink-0"
              style={{
                boxShadow: 'inset 0 0 0 1px var(--swatch-ring, rgb(0 0 0 / 0.14))',
                background:
                  value === 'transparent' || !value
                    ? 'linear-gradient(135deg, #fff 44%, #ef4444 44%, #ef4444 56%, #fff 56%)'
                    : normalized,
              }}
            />
            {showHexText && (
              <span className="font-mono text-[12px] text-[var(--velum-ink)] truncate">
                {value === 'transparent' || !value ? 'None' : normalized}
              </span>
            )}
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent align="end" className="w-60 p-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold text-[var(--velum-ink)]">{ariaLabel}</span>
          {allowClear && (
            <button
              type="button"
              onClick={() => {
                onClear?.();
                onChange('transparent');
                setOpen(false);
              }}
              className="h-6 px-1.5 rounded-[5px] text-[11px] font-medium text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11.5px] font-mono text-[var(--velum-ink-muted)]">
              #
            </span>
            <input
              type="text"
              aria-label={`${ariaLabel} hex`}
              value={hexDraft}
              onChange={(e) => commitHex(e.target.value)}
              placeholder="181A1F"
              className="h-8 w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 pl-5 pr-2 font-mono text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface)]"
            />
          </div>
          <label
            title="Custom color picker"
            className="h-8 w-8 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer relative shrink-0"
          >
            <Pipette className="w-3.5 h-3.5 text-[var(--velum-ink-secondary)]" />
            <input
              type="color"
              aria-label={`${ariaLabel} spectrum`}
              value={normalized || '#181A1F'}
              onChange={(e) => {
                const up = e.target.value.toUpperCase();
                setHexDraft(up.replace('#', ''));
                onChange(up);
              }}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
        </div>

        {docPalette.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
              Document colors
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {docPalette.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  aria-label={`Select color ${hex}`}
                  onClick={() => {
                    setHexDraft(hex.replace('#', ''));
                    onChange(hex);
                  }}
                  className={`h-5 w-5 rounded-[5px] border border-black/15 cursor-pointer transition-transform hover:scale-110 ${
                    normalized === hex
                      ? 'ring-2 ring-[var(--velum-accent-brand)] ring-offset-1 ring-offset-[var(--velum-surface)]'
                      : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Palette</div>
          <div className="grid grid-cols-6 gap-1.5">
            {QUICK_PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                title={hex}
                aria-label={`Select swatch ${hex}`}
                onClick={() => {
                  setHexDraft(hex.replace('#', ''));
                  onChange(hex);
                  setOpen(false);
                }}
                className={`h-6 w-full rounded-[5px] border border-black/10 cursor-pointer transition-transform hover:scale-105 ${
                  normalized === hex
                    ? 'ring-2 ring-[var(--velum-accent-brand)] ring-offset-1 ring-offset-[var(--velum-surface)]'
                    : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
