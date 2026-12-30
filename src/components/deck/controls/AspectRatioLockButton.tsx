import React from 'react';
import { IconAspectLock, IconAspectUnlock } from '../DeckEditorIcons';

export interface AspectRatioLockButtonProps {
  locked: boolean;
  onToggle: () => void;
  testId?: string;
}

/**
 * Compact Figma UI3 aspect-ratio link toggle nestled between W and H fields.
 */
export function AspectRatioLockButton({ locked, onToggle, testId }: AspectRatioLockButtonProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={locked ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
      aria-pressed={locked}
      title={locked ? 'Proportions locked (click to unlock)' : 'Lock proportions'}
      onClick={onToggle}
      className={`deck-tactile-btn h-[28px] w-[24px] shrink-0 rounded-[7px] inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--velum-accent-brand)] ${
        locked
          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
          : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
      }`}
    >
      {locked ? <IconAspectLock size={14} /> : <IconAspectUnlock size={14} />}
    </button>
  );
}
