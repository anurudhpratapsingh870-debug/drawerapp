import React, { useEffect, useState } from 'react';
import { Pipette } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../../ui';

const QUICK_SWATCHES = [
  '#181a1f', '#4b5563', '#9ca3af', '#e5e7eb', '#faf6ee', '#ffffff',
  '#3b4be0', '#6366f1', '#0ea5e9', '#14b8a6', '#16a34a', '#84cc16',
  '#f59e0b', '#ea5216', '#ef4444', '#ec4899', '#a855f7', '#78350f',
  '#eef2fc', '#e0f2fe', '#dcfce7', '#fff0bc', '#fdf1ee', '#faf4ff',
];

export interface ColorSwatchChipProps {
  color: string;
  label?: string;
  ariaLabel: string;
  documentColors?: string[];
  brandColors?: string[];
  showHex?: boolean;
  onChange: (hex: string) => void;
  testId?: string;
  className?: string;
}

/**
 * Compact 18px transparency-checkerboard color swatch chip + optional HEX readout.
 * Opens a single flat popover (zero nested popovers) with HEX input, EyeDropper,
 * document/brand colors, quick swatches, native spectrum input, and Transparent.
 */
export function ColorSwatchChip({
  color,
  label,
  ariaLabel,
  documentColors = [],
  brandColors = [],
  showHex = true,
  onChange,
  testId,
  className = '',
}: ColorSwatchChipProps) {
  const safeHex = (color || '#181a1f').trim();
  const [hexDraft, setHexDraft] = useState(safeHex.toUpperCase());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setHexDraft(safeHex.toUpperCase());
  }, [safeHex]);

  const supportsEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;
  const paletteRow = Array.from(new Set([...brandColors, ...documentColors].filter((c) => c && c !== 'transparent'))).slice(0, 12);

  const commitHex = () => {
    const clean = hexDraft.trim();
    if (clean.toLowerCase() === 'none' || clean.toLowerCase() === 'transparent') {
      onChange('transparent');
      setHexDraft('TRANSPARENT');
      return;
    }
    const withHash = clean.startsWith('#') ? clean : `#${clean}`;
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(withHash)) {
      const normalized =
        withHash.length === 4
          ? `#${withHash[1]}${withHash[1]}${withHash[2]}${withHash[2]}${withHash[3]}${withHash[3]}`
          : withHash;
      onChange(normalized.toLowerCase());
      setHexDraft(normalized.toUpperCase());
    } else {
      setHexDraft(safeHex.toUpperCase());
    }
  };

  const handleEyeDropper = async () => {
    try {
      // @ts-expect-error EyeDropper API is not in standard TS DOM lib yet
      const dropper = new window.EyeDropper();
      const res = (await dropper.open()) as { sRGBHex?: string };
      if (res?.sRGBHex) onChange(res.sRGBHex.toLowerCase());
    } catch {
      // user cancelled eyedropper
    }
  };

  return (
    <div className={`flex items-center gap-1.5 min-w-0 ${className}`}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            data-testid={testId}
            aria-label={ariaLabel}
            className="deck-tactile-btn h-[28px] w-full flex items-center gap-2 px-1.5 rounded-[7px] bg-[var(--velum-surface-muted)]/85 hover:bg-[var(--velum-surface-muted)] border border-transparent hover:border-[var(--velum-border)] cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-[var(--velum-accent-brand)]"
          >
            <span
              className="deck-checkerboard relative h-[18px] w-[18px] rounded-[4px] overflow-hidden shrink-0"
              style={{ boxShadow: 'inset 0 0 0 1px var(--swatch-ring, rgb(0 0 0 / 0.14))' }}
            >
              <span
                className="absolute inset-0"
                style={{ backgroundColor: safeHex === 'transparent' ? 'transparent' : safeHex }}
              />
            </span>
            {showHex ? (
              <span className="text-[11.5px] font-mono tabular-nums text-[var(--velum-ink)] truncate">
                {safeHex === 'transparent' ? 'None' : safeHex.toUpperCase()}
              </span>
            ) : label ? (
              <span className="text-[11.5px] font-medium text-[var(--velum-ink)] truncate">
                {label}
              </span>
            ) : null}
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-[238px] p-3 space-y-2.5 bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)] rounded-[10px]"
        >
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              aria-label={`${ariaLabel} spectrum`}
              value={/^#[0-9a-f]{6}$/i.test(safeHex) ? safeHex : '#181a1f'}
              onChange={(e) => {
                onChange(e.target.value.toLowerCase());
                setHexDraft(e.target.value.toUpperCase());
              }}
              className="w-7 h-7 rounded-[6px] border border-[var(--velum-border)] bg-transparent p-0.5 cursor-pointer shrink-0"
            />
            <input
              type="text"
              aria-label={`${ariaLabel} hex`}
              value={hexDraft}
              onChange={(e) => setHexDraft(e.target.value)}
              onBlur={commitHex}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitHex();
              }}
              className="flex-1 min-w-0 h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[11.5px] tabular-nums text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            />
            {supportsEyeDropper && (
              <button
                type="button"
                aria-label="Pick color from screen"
                title="Eyedropper"
                onClick={() => void handleEyeDropper()}
                className="deck-tactile-btn h-7 w-7 shrink-0 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-border)]/70 inline-flex items-center justify-center text-[var(--velum-ink-secondary)] cursor-pointer"
              >
                <Pipette size={13} />
              </button>
            )}
          </div>

          {paletteRow.length > 0 && (
            <div className="space-y-1">
              <span className="block text-[10.5px] font-medium text-[var(--velum-ink-muted)]">Document &amp; brand</span>
              <div className="grid grid-cols-6 gap-1.5">
                {paletteRow.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    title={hex.toUpperCase()}
                    onClick={() => {
                      onChange(hex.toLowerCase());
                      setHexDraft(hex.toUpperCase());
                    }}
                    className={`h-6 w-full rounded-[5px] border cursor-pointer transition-transform hover:scale-105 ${
                      safeHex.toLowerCase() === hex.toLowerCase()
                        ? 'ring-2 ring-[var(--velum-accent-brand)] border-white'
                        : 'border-black/15'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-6 gap-1.5">
            {QUICK_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Swatch ${hex}`}
                title={hex.toUpperCase()}
                onClick={() => {
                  onChange(hex);
                  setHexDraft(hex.toUpperCase());
                }}
                className={`h-6 w-full rounded-[5px] border cursor-pointer transition-transform hover:scale-105 ${
                  safeHex.toLowerCase() === hex.toLowerCase()
                    ? 'ring-2 ring-[var(--velum-accent-brand)] border-white'
                    : 'border-black/12'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onChange('transparent');
              setHexDraft('TRANSPARENT');
            }}
            className="deck-tactile-btn w-full h-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="deck-checkerboard w-3.5 h-3.5 rounded-[3px] border border-[var(--velum-border-strong)]" aria-hidden="true" />
            <span>No fill (Transparent)</span>
          </button>
        </PopoverContent>
      </Popover>
    </div>
  );
}
