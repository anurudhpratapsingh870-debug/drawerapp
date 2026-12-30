import React, { useState } from 'react';
import { History } from 'lucide-react';
import type { SceneDocument } from '../../types/excalidraw';
import type { DeckSlide, DeckState } from '../../utils/deckEngine';
import { computeDeckVersionDiff } from '../../utils/deckVersionDiff';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  EmptyState,
  ErrorState,
} from '@/src/components/ui';

export interface DeckRevisionItem {
  id: string;
  label: string;
  savedAt: string;
  slideCount: number;
  slides: DeckSlide[];
}

export interface DeckHistoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentSlides: DeckSlide[];
  localSnapshots?: { id: string; label: string; savedAt: string; slides: DeckSlide[] }[];
  serverRevisions: DeckRevisionItem[];
  revisionsLoading: boolean;
  revisionsError: string | null;
  allScenes: SceneDocument[];
  canvasWidth: number;
  canvasHeight: number;
  onRetryLoad: () => void;
  onSaveSnapshot: (label: string) => void;
  onRestoreSlides: (slides: DeckSlide[], label: string) => void;
}

export function DeckHistoryModal({
  open,
  onOpenChange,
  currentSlides,
  localSnapshots = [],
  serverRevisions,
  revisionsLoading,
  revisionsError,
  allScenes,
  canvasWidth,
  canvasHeight,
  onRetryLoad,
  onSaveSnapshot,
  onRestoreSlides,
}: DeckHistoryModalProps) {
  const [snapshotLabel, setSnapshotLabel] = useState('');

  const items =
    serverRevisions.length > 0
      ? serverRevisions.map((r) => ({
          id: r.id,
          label: r.label,
          savedAt: new Date(r.savedAt).toLocaleString(),
          slides: r.slides,
          source: 'Server' as const,
        }))
      : localSnapshots.map((s) => ({ ...s, source: 'Local' as const }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="md"
        data-testid="deck-history-modal"
        className="max-w-xl rounded-[16px] p-0 overflow-hidden bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)]"
      >
        <div className="px-6 py-4 border-b border-[var(--velum-border)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="text-[15px] font-semibold text-[var(--velum-ink)]">
              Version history
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5">
              Save named checkpoints with visual slide covers and roll back cleanly.
            </DialogDescription>
          </div>
        </div>
        <div className="p-6 space-y-5 text-[13px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveSnapshot(snapshotLabel.trim() || `Checkpoint ${items.length + 1}`);
              setSnapshotLabel('');
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              aria-label="Version label"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              placeholder="Name this version (e.g. Pre-review draft)"
              className="flex-1 h-9 px-3.5 rounded-[9px] bg-[var(--velum-surface-muted)] border border-transparent text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] transition-colors"
            />
            <Button type="submit" variant="primary" size="md" className="shrink-0">
              Save version
            </Button>
          </form>

          {revisionsError && (
            <ErrorState
              compact
              title="Couldn't load server revisions"
              message={revisionsError}
              onRetry={onRetryLoad}
            />
          )}

          <div className="relative space-y-1.5 max-h-80 overflow-y-auto velum-thin-scroll pr-1">
            {revisionsLoading && serverRevisions.length === 0 ? (
              <div className="space-y-2 py-2" aria-busy="true">
                {[0, 1].map((k) => (
                  <div key={k} className="flex items-center gap-3 px-2 py-2">
                    <div className="w-[84px] aspect-video rounded-[6px] bg-[var(--velum-surface-muted)] animate-pulse shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-2/3 rounded bg-[var(--velum-surface-muted)] animate-pulse" />
                      <div className="h-3 w-1/3 rounded bg-[var(--velum-surface-muted)] animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                compact
                icon={<History className="w-5 h-5" />}
                title="No saved versions yet"
                description="Save a checkpoint before big edits or client reviews."
              />
            ) : (
              items.map((snap, sIdx) => {
                const coverSlide = snap.slides[0];
                const diff = computeDeckVersionDiff(
                  { slides: snap.slides } as DeckState,
                  { slides: currentSlides } as DeckState
                );
                const diffSummary: string[] = [];
                if (diff.addedSlides > 0) diffSummary.push(`+${diff.addedSlides} added`);
                if (diff.removedSlides > 0) diffSummary.push(`-${diff.removedSlides} removed`);
                if (diff.modifiedSlides > 0) diffSummary.push(`~${diff.modifiedSlides} modified`);
                if (diff.totalWordDelta !== 0) diffSummary.push(`${diff.totalWordDelta > 0 ? '+' : ''}${diff.totalWordDelta} words`);
                return (
                  <div
                    key={snap.id}
                    data-testid={`deck-history-row-${snap.id}`}
                    className="group flex items-center gap-3 px-2.5 py-2 rounded-[10px] hover:bg-[var(--velum-surface-muted)]/75 transition-colors border border-transparent hover:border-[var(--velum-border)]"
                  >
                    <div
                      className="w-[88px] shrink-0 rounded-[6px] overflow-hidden border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] shadow-xs"
                      style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
                    >
                      {coverSlide ? (
                        <DeckScaledSlideThumb
                          slide={coverSlide}
                          allScenes={allScenes}
                          canvasWidth={canvasWidth}
                          canvasHeight={canvasHeight}
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${sIdx === 0 ? 'bg-[var(--velum-accent-brand)]' : 'bg-[var(--velum-border-strong)]'}`}
                          aria-hidden="true"
                        />
                        <span className="text-[13px] font-semibold text-[var(--velum-ink)] truncate">
                          {snap.label}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${snap.source === 'Server' ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]' : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]'}`}
                        >
                          {snap.source}
                        </span>
                      </div>
                      <div className="text-[11.5px] text-[var(--velum-ink-muted)] tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2">
                        <span>{snap.savedAt}</span>
                        <span>
                          · {snap.slides.length} {snap.slides.length === 1 ? 'page' : 'pages'}
                        </span>
                        {diffSummary.length > 0 ? (
                          <span className="text-[var(--velum-accent-brand)] font-medium">
                            · {diffSummary.join(' · ')}
                          </span>
                        ) : (
                          <span>· Identical to current</span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        if (!Array.isArray(snap.slides) || snap.slides.length === 0) return;
                        onRestoreSlides(structuredClone(snap.slides), snap.label);
                        onOpenChange(false);
                      }}
                      className="shrink-0"
                    >
                      Restore
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
