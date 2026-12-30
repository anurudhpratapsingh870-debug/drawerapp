import React from 'react';
import {
  IconBorderAll,
  IconBorderInner,
  IconBorderNone,
  IconBorderOuter,
  IconBorderSide,
} from '../DeckEditorIcons';

export type BorderPresetId = 'all' | 'outer' | 'inner' | 'none' | 'top' | 'bottom' | 'left' | 'right';

export interface BorderSideMatrixProps {
  active: BorderPresetId;
  onSelect: (preset: BorderPresetId) => void;
  compact?: boolean;
}

const PRESETS: Array<{ id: BorderPresetId; label: string; icon: React.ReactNode }> = [
  { id: 'all', label: 'All borders', icon: <IconBorderAll size={14} /> },
  { id: 'outer', label: 'Outer borders', icon: <IconBorderOuter size={14} /> },
  { id: 'inner', label: 'Inner grid', icon: <IconBorderInner size={14} /> },
  { id: 'none', label: 'No borders', icon: <IconBorderNone size={14} /> },
  { id: 'top', label: 'Top border', icon: <IconBorderSide side="top" size={14} /> },
  { id: 'bottom', label: 'Bottom border', icon: <IconBorderSide side="bottom" size={14} /> },
  { id: 'left', label: 'Left border', icon: <IconBorderSide side="left" size={14} /> },
  { id: 'right', label: 'Right border', icon: <IconBorderSide side="right" size={14} /> },
];

/**
 * 4×2 visual border-side matrix inspired by Google Sheets & Figma table stroke controls.
 */
export function BorderSideMatrix({ active, onSelect, compact = false }: BorderSideMatrixProps) {
  return (
    <div
      role="group"
      aria-label="Border sides"
      className={`grid grid-cols-4 gap-1 ${compact ? '' : 'p-1 rounded-[8px] bg-[var(--velum-surface-muted)]/60'}`}
    >
      {PRESETS.map((preset) => {
        const isOn = active === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            data-testid={`deck-border-preset-${preset.id}`}
            title={preset.label}
            aria-label={preset.label}
            aria-pressed={isOn}
            onClick={() => onSelect(preset.id)}
            className={`deck-tactile-btn h-[28px] rounded-[6px] inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--velum-accent-brand)] ${
              isOn
                ? 'bg-[var(--velum-surface)] text-[var(--velum-accent-brand)] shadow-[0_1px_2px_rgba(15,23,42,0.12)] ring-1 ring-[var(--velum-accent-brand)]/45'
                : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface)]/80 hover:text-[var(--velum-ink)]'
            }`}
          >
            {preset.icon}
          </button>
        );
      })}
    </div>
  );
}
