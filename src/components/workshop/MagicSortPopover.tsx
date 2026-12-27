import React, { useEffect, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  exportStickiesToMarkdown,
  magicSortStickies,
  isStickyElement,
} from '../../utils/huddleEngine';
import { canvasAudio } from '../../utils/canvasAudioEngine';
import { IconClose, IconSpark } from '../icons/VelumIcons';
import { CalqueCheckbox } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';

export interface MagicSortPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  stickies: ExcalidrawElement[];
  onApplySort: (updatedStickies: ExcalidrawElement[], headers: ExcalidrawElement[]) => void;
  onClusterByTheme?: () => void;
  viewportCenter: { x: number; y: number };
}

export function MagicSortPopover({
  isOpen,
  onClose,
  stickies,
  onApplySort,
  onClusterByTheme,
  viewportCenter,
}: MagicSortPopoverProps) {
  const [wrapInFrames, setWrapInFrames] = useState(true);
  const [crossTag, setCrossTag] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const validStickies = stickies.filter(
    (e) =>
      !e.isDeleted &&
      (isStickyElement(e) ||
        (e.type === 'rectangle' && !e.shapeVariant && Boolean(e.text?.trim())))
  );

  const handleSort = (criterion: 'color' | 'author' | 'tag' | 'votes') => {
    if (validStickies.length === 0) return;

    const minStickyX = validStickies.reduce((acc, s) => Math.min(acc, s.x), Infinity);
    const minStickyY = validStickies.reduce((acc, s) => Math.min(acc, s.y), Infinity);
    const originX = Math.max(
      48,
      Number.isFinite(minStickyX) ? Math.round(minStickyX) : Math.round(viewportCenter.x - 300)
    );
    const originY = Math.max(
      120,
      Number.isFinite(minStickyY) ? Math.round(minStickyY - 44) : Math.round(viewportCenter.y - 200)
    );

    const { updatedStickies, headers, frames } = magicSortStickies(validStickies, criterion, {
      originX,
      originY,
      colWidth: 200,
      gapX: 36,
      gapY: 20,
      wrapInFrames,
      tagStrategy: crossTag ? 'all' : 'first',
    });

    const existingIds = new Set(validStickies.map((s) => s.id));
    const existingUpdates = updatedStickies.filter((s) => existingIds.has(s.id));
    const duplicateCopies = updatedStickies.filter((s) => !existingIds.has(s.id));

    const extras = [
      ...(frames || []),
      ...headers,
      ...duplicateCopies,
    ];
    onApplySort(existingUpdates, extras);
    canvasAudio.play('snap');
    onClose();
  };

  const handleCopyMarkdown = () => {
    const md = exportStickiesToMarkdown(validStickies, { title: 'Workshop Stickies' });
    navigator.clipboard?.writeText(md).then(
      () => {
        setCopiedMd(true);
        window.setTimeout(() => setCopiedMd(false), 1800);
      },
      (err) => {
        console.warn('[MagicSortPopover] Clipboard write blocked:', err);
      }
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="magic-sort-popover"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 oc-command-overlay"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[356px] rounded-[12px] oc-command-dialog oc-floating-paper shadow-[0_12px_32px_rgba(0,0,0,0.18)] p-4 space-y-3"
      >
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-[8px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] flex items-center justify-center">
              <IconSpark className="w-3.5 h-3.5" />
            </div>
            <div>
              <h4 className="text-[13px] font-semibold text-[var(--velum-ink)]">
                Magic Sort Stickies
              </h4>
              <p className="text-[11px] text-[var(--velum-ink-muted)]">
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
            className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            data-testid="magic-sort-tag-btn"
            onClick={() => handleSort('tag')}
            className="w-full p-2.5 rounded-[12px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">Sort by Tag (#tag)</div>
              <div className="text-[11px] text-[var(--velum-ink-muted)]">Extract tags like #frontend, #p0, #ux</div>
            </div>
            <span className="text-[var(--velum-accent)] font-mono font-bold">#</span>
          </button>

          <button
            type="button"
            data-testid="magic-sort-color-btn"
            onClick={() => handleSort('color')}
            className="w-full p-2.5 rounded-[12px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">Sort by Color</div>
              <div className="text-[11px] text-[var(--velum-ink-muted)]">Named color columns (Sunny Yellow, Mint…)</div>
            </div>
            <span className="w-3 h-3 rounded-full bg-amber-300 border border-black/15" />
          </button>

          <button
            type="button"
            data-testid="magic-sort-author-btn"
            onClick={() => handleSort('author')}
            className="w-full p-2.5 rounded-[12px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">Sort by Author</div>
              <div className="text-[11px] text-[var(--velum-ink-muted)]">Organize by participant ownership</div>
            </div>
            <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">@</span>
          </button>

          <button
            type="button"
            data-testid="magic-sort-votes-btn"
            onClick={() => handleSort('votes')}
            className="w-full p-2.5 rounded-[12px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-between text-left cursor-pointer transition-colors"
          >
            <div>
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">Sort by Votes</div>
              <div className="text-[11px] text-[var(--velum-ink-muted)]">Top voted, voted, and unvoted columns</div>
            </div>
            <span className="text-[11px] font-mono text-[var(--velum-ink-muted)]">▲</span>
          </button>

          {onClusterByTheme && (
            <button
              type="button"
              data-testid="magic-sort-theme-btn"
              onClick={() => {
                onClusterByTheme();
                canvasAudio.play('snap');
                onClose();
              }}
              className="w-full p-2.5 rounded-[12px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/40 flex items-center justify-between text-left cursor-pointer transition-colors"
            >
              <div>
                <div className="text-[12px] font-semibold text-[var(--velum-ink)]">Cluster by Theme</div>
                <div className="text-[11px] text-[var(--velum-ink-muted)]">Group by semantic intent &amp; sentiment</div>
              </div>
              <IconSpark className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
            </button>
          )}
        </div>

        <div className="pt-2 border-t border-[var(--velum-border)] flex flex-col gap-2 text-[11px] text-[var(--velum-ink-secondary)]">
          <div className="flex items-center justify-between gap-2">
            <CalqueCheckbox
              checked={wrapInFrames}
              onChange={(next) => {
                playTactileSound('tick');
                setWrapInFrames(next);
              }}
              label="Wrap columns in Section Frames"
              className="text-[11px] text-[var(--velum-ink-secondary)]"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <CalqueCheckbox
              checked={crossTag}
              onChange={(next) => {
                playTactileSound('tick');
                setCrossTag(next);
              }}
              label="Duplicate cards for multi-#tag"
              className="text-[11px] text-[var(--velum-ink-secondary)]"
            />
            <button
              type="button"
              onClick={() => {
                playTactileSound('copy');
                handleCopyMarkdown();
              }}
              className="text-[11px] font-medium text-[var(--velum-accent)] hover:underline cursor-pointer shrink-0"
            >
              {copiedMd ? 'Copied MD' : 'Copy MD'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
