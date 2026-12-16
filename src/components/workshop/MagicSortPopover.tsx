import React from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import { magicSortStickies } from '../../utils/huddleEngine';
import { canvasAudio } from '../../utils/canvasAudioEngine';
import { IconCheck, IconClose, IconLayers, IconSpark } from '../icons/VelumIcons';

export interface MagicSortPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  stickies: ExcalidrawElement[];
  onApplySort: (updatedStickies: ExcalidrawElement[], headers: ExcalidrawElement[]) => void;
  viewportCenter: { x: number; y: number };
}

export function MagicSortPopover({
  isOpen,
  onClose,
  stickies,
  onApplySort,
  viewportCenter,
}: MagicSortPopoverProps) {
  if (!isOpen) return null;

  const validStickies = stickies.filter(
    (e) =>
      !e.isDeleted &&
      (e.type === 'sticky' ||
        e.shapeVariant === 'sticky' ||
        (e.type === 'rectangle' && !e.shapeVariant && Boolean(e.text?.trim())))
  );

  const handleSort = (criterion: 'color' | 'author' | 'tag' | 'votes') => {
    if (validStickies.length === 0) return;

    const minStickyX = validStickies.reduce((acc, s) => Math.min(acc, s.x), Infinity);
    const minStickyY = validStickies.reduce((acc, s) => Math.min(acc, s.y), Infinity);
    const originX = Number.isFinite(minStickyX)
      ? Math.round(minStickyX)
      : Math.round(viewportCenter.x - 300);
    const originY = Number.isFinite(minStickyY)
      ? Math.round(minStickyY - 44)
      : Math.round(viewportCenter.y - 200);

    const { updatedStickies, headers } = magicSortStickies(validStickies, criterion, {
      originX,
      originY,
      colWidth: 200,
      gapX: 36,
      gapY: 20,
    });

    onApplySort(updatedStickies, headers);
    canvasAudio.play('snap');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="magic-sort-popover"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-[340px] rounded-[14px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-2xl p-4 space-y-3 velum-animate-in">
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-[6px] bg-purple-500/15 text-purple-600 flex items-center justify-center">
              <IconSpark className="w-3.5 h-3.5" />
            </div>
            <div>
              <h4 className="text-[13px] font-semibold text-[var(--velum-ink)]">
                Magic Sort Stickies
              </h4>
              <p className="text-[10.5px] text-[var(--velum-ink-muted)]">
                Cluster {validStickies.length} stickies into clean columns.
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="magic-sort-close-btn"
            aria-label="Close Magic Sort"
            title="Close"
            onClick={onClose}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            data-testid="magic-sort-color-btn"
            onClick={() => handleSort('color')}
            className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">By Sticky Color</div>
              <div className="text-[10.5px] text-[var(--velum-ink-muted)]">Group into yellow, green, blue, pink rows</div>
            </div>
            <span className="text-amber-500 font-bold">🎨</span>
          </button>

          <button
            type="button"
            data-testid="magic-sort-author-btn"
            onClick={() => handleSort('author')}
            className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">By Author / Contributor</div>
              <div className="text-[10.5px] text-[var(--velum-ink-muted)]">Organize by participant ownership</div>
            </div>
            <span className="text-blue-500 font-bold">👤</span>
          </button>

          <button
            type="button"
            data-testid="magic-sort-tag-btn"
            onClick={() => handleSort('tag')}
            className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">Sort by Tag</div>
              <div className="text-[10.5px] text-[var(--velum-ink-muted)]">Extract tags like #frontend, #p0, #ux</div>
            </div>
            <span className="text-emerald-500 font-bold">🏷️</span>
          </button>

          <button
            type="button"
            data-testid="magic-sort-votes-btn"
            onClick={() => handleSort('votes')}
            className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">By Dot-Vote Count</div>
              <div className="text-[10.5px] text-[var(--velum-ink-muted)]">Top voted, voted, and unvoted columns</div>
            </div>
            <span className="text-rose-500 font-bold">⭐</span>
          </button>
        </div>
      </div>
    </div>
  );
}
