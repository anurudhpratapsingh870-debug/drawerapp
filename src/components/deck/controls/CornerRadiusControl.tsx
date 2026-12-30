import React, { useState } from 'react';
import { IconCornerAll, IconCornerIndividual } from '../DeckEditorIcons';
import { ScrubbableNumberField } from './ScrubbableNumberField';

export interface CornerRadiusControlProps {
  radius: number;
  corners?: { tl: number; tr: number; br: number; bl: number };
  onChangeRadius: (next: number) => void;
  onChangeCorners?: (next: { tl: number; tr: number; br: number; bl: number }) => void;
  onCommitStart?: () => void;
}

/**
 * Figma UI3 corner radius control: single uniform scrubbable input with expandable
 * 4-corner (TL / TR / BL / BR) grid + quick Pill preset.
 */
export function CornerRadiusControl({
  radius,
  corners,
  onChangeRadius,
  onChangeCorners,
  onCommitStart,
}: CornerRadiusControlProps) {
  const [expanded, setExpanded] = useState(false);
  const c = corners || { tl: radius, tr: radius, br: radius, bl: radius };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1">
        <ScrubbableNumberField
          label={<IconCornerAll size={13} />}
          value={radius}
          min={0}
          max={999}
          step={1}
          unit="px"
          ariaLabel="Corner radius"
          onCommitStart={onCommitStart}
          onChange={onChangeRadius}
          className="flex-1"
        />
        {onChangeCorners && (
          <button
            type="button"
            data-testid="deck-corner-expand-btn"
            aria-label="Toggle independent corners"
            aria-expanded={expanded}
            title="Independent corners"
            onClick={() => setExpanded((v) => !v)}
            className={`deck-tactile-btn h-[28px] w-[26px] shrink-0 rounded-[7px] inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--velum-accent-brand)] ${
              expanded
                ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            <IconCornerIndividual size={13} />
          </button>
        )}
      </div>
      {expanded && onChangeCorners && (
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          {([
            ['tl', 'TL'],
            ['tr', 'TR'],
            ['bl', 'BL'],
            ['br', 'BR'],
          ] as const).map(([key, label]) => (
            <ScrubbableNumberField
              key={key}
              label={label}
              value={c[key]}
              min={0}
              max={999}
              step={1}
              ariaLabel={`${label} corner radius`}
              onCommitStart={onCommitStart}
              onChange={(val) => onChangeCorners({ ...c, [key]: val })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
