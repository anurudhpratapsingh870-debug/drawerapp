import React, { useEffect, useRef, useState } from 'react';
import { ArrowRightLeft, Copy, Eye, EyeOff, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import type { SceneDocument } from '../../types/excalidraw';
import type { DeckSlide, DeckSlideTransition } from '../../utils/deckEngine';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Slider,
} from '@/src/components/ui';
import { IconPlus } from '../icons/VelumIcons';

const TRANSITION_CHOICES: Array<{ id: DeckSlideTransition; label: string; hint: string }> = [
  { id: 'fade', label: 'Fade', hint: 'Smooth cross-dissolve' },
  { id: 'slide', label: 'Slide', hint: 'Horizontal slide' },
  { id: 'push', label: 'Push', hint: 'Directional push' },
  { id: 'scale', label: 'Scale', hint: 'Subtle zoom depth' },
  { id: 'match-move', label: 'Match & Move', hint: 'Interpolate matching layers' },
];

export interface DeckBottomPagesStripProps {
  slides: DeckSlide[];
  activeSlideId: string;
  selectedSlideIds: string[];
  allScenes: SceneDocument[];
  canvasWidth: number;
  canvasHeight: number;
  thumbListRef: React.RefObject<HTMLDivElement | null>;
  onSelectSlide: (slideId: string) => void;
  onSetSelectedSlideIds: React.Dispatch<React.SetStateAction<string[]>>;
  onToggleSlideBulkSelect: (slideId: string) => void;
  onBulkDuplicateSlides: () => void;
  onBulkDeleteSlides: () => void;
  onAddSlideAfter: (afterSlideId?: string) => void;
  onDuplicateSlide: (slideId: string) => void;
  onDeleteSlide: (slideId: string) => void;
  onToggleSlideHidden: (slideId: string) => void;
  onReorderSlide: (sourceId: string, finalIdx: number) => void;
  onUpdateSlideTransition: (
    slideId: string,
    transition: DeckSlideTransition,
    durationSec: number,
    applyAll: boolean
  ) => void;
}

export function DeckBottomPagesStrip({
  slides,
  activeSlideId,
  selectedSlideIds,
  allScenes,
  canvasWidth,
  canvasHeight,
  thumbListRef,
  onSelectSlide,
  onSetSelectedSlideIds,
  onToggleSlideBulkSelect,
  onBulkDuplicateSlides,
  onBulkDeleteSlides,
  onAddSlideAfter,
  onDuplicateSlide,
  onDeleteSlide,
  onToggleSlideHidden,
  onReorderSlide,
  onUpdateSlideTransition,
}: DeckBottomPagesStripProps) {
  const dragSlideIdRef = useRef<string | null>(null);
  const dropInsertIdxRef = useRef<number | null>(null);
  const [dragSlideId, setDragSlideId] = useState<string | null>(null);
  const [dropInsertIdx, setDropInsertIdx] = useState<number | null>(null);
  const [openTransitionSlideId, setOpenTransitionSlideId] = useState<string | null>(null);
  // Virtualization window for 100+ slide decks
  const [visibleRange, setVisibleRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 30,
  });

  useEffect(() => {
    const el = thumbListRef.current;
    if (!el || slides.length <= 36) {
      setVisibleRange({ start: 0, end: slides.length });
      return;
    }
    const updateWindow = () => {
      const approxItemW = 148;
      const start = Math.max(0, Math.floor(el.scrollLeft / approxItemW) - 8);
      const count = Math.ceil(el.clientWidth / approxItemW) + 16;
      setVisibleRange({ start, end: Math.min(slides.length, start + count) });
    };
    updateWindow();
    el.addEventListener('scroll', updateWindow, { passive: true });
    window.addEventListener('resize', updateWindow);
    return () => {
      el.removeEventListener('scroll', updateWindow);
      window.removeEventListener('resize', updateWindow);
    };
  }, [slides.length, thumbListRef]);

  const getInsertIndex = (event: React.DragEvent<HTMLDivElement>) => {
    const list = event.currentTarget;
    const horizontal = getComputedStyle(list).flexDirection === 'row';
    const thumbnails = Array.from(list.querySelectorAll<HTMLElement>('[data-deck-thumb-idx]'));
    const target = thumbnails.findIndex((thumbnail) => {
      const rect = thumbnail.getBoundingClientRect();
      return horizontal
        ? event.clientX < rect.left + rect.width / 2
        : event.clientY < rect.top + rect.height / 2;
    });
    return target < 0 ? slides.length : target;
  };

  return (
    <aside
      className="deck-filmstrip deck-pages-strip"
      aria-label="Slides"
      data-testid="deck-bottom-pages-strip"
    >
      {selectedSlideIds.length > 0 && (
        <div className="px-3 h-8 border-b border-[var(--velum-border)] bg-[var(--velum-accent-brand-soft)]/60 flex items-center justify-between gap-2 text-[11.5px] shrink-0">
          <span className="font-semibold text-[var(--velum-accent-brand)] tabular-nums">
            {selectedSlideIds.length} selected
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Duplicate selected slides"
              onClick={onBulkDuplicateSlides}
              className="h-6 px-2.5 rounded-full bg-[var(--velum-surface)] text-[var(--velum-ink)] font-medium shadow-xs hover:bg-[var(--velum-surface-hover)] cursor-pointer transition-colors"
            >
              Duplicate
            </button>
            <button
              type="button"
              aria-label="Delete selected slides"
              onClick={onBulkDeleteSlides}
              className="h-6 px-2.5 rounded-full bg-[var(--velum-surface)] text-[var(--velum-danger)] font-medium shadow-xs hover:bg-[var(--velum-danger)]/10 cursor-pointer transition-colors"
            >
              Delete
            </button>
            <button
              type="button"
              aria-label="Clear slide selection"
              onClick={() => onSetSelectedSlideIds([])}
              className="h-6 w-6 rounded-full text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)] flex items-center justify-center cursor-pointer transition-colors"
            >
              ×
            </button>
          </div>
        </div>
      )}
      <div
        ref={thumbListRef}
        data-testid="deck-thumb-rail-list"
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const item = (event.target as HTMLElement).closest<HTMLElement>('[data-deck-thumb-idx]');
          if (!item) return;
          const current = Number(item.dataset.deckThumbIdx);
          const last = slides.length - 1;
          const targets: Record<string, number> = {
            ArrowLeft: current - 1,
            ArrowUp: current - 1,
            ArrowRight: current + 1,
            ArrowDown: current + 1,
            Home: 0,
            End: last,
          };
          const target = targets[event.key];
          if (target === undefined) return;
          event.preventDefault();
          const index = Math.min(last, Math.max(0, target));
          onSelectSlide(slides[index].id);
          event.currentTarget.querySelector<HTMLElement>(`[data-deck-thumb-idx="${index}"]`)?.focus();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          const nextIdx = getInsertIndex(e);
          dropInsertIdxRef.current = nextIdx;
          if (dropInsertIdx !== nextIdx) setDropInsertIdx(nextIdx);
        }}
        onDragLeave={(e) => {
          if (
            thumbListRef.current &&
            (!e.relatedTarget || !thumbListRef.current.contains(e.relatedTarget as Node))
          ) {
            dropInsertIdxRef.current = null;
            setDropInsertIdx(null);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          const sourceId =
            dragSlideIdRef.current || dragSlideId || e.dataTransfer.getData('text/plain');
          const srcIdx = slides.findIndex((s) => s.id === sourceId);
          const rawTarget = dropInsertIdxRef.current ?? getInsertIndex(e);
          if (sourceId && srcIdx !== -1) {
            const finalIdx =
              rawTarget > srcIdx
                ? Math.min(slides.length - 1, rawTarget - 1)
                : Math.max(0, rawTarget);
            if (finalIdx !== srcIdx) {
              onReorderSlide(sourceId, finalIdx);
            }
          }
          dragSlideIdRef.current = null;
          dropInsertIdxRef.current = null;
          setDragSlideId(null);
          setDropInsertIdx(null);
        }}
        className="deck-filmstrip-list velum-thin-scroll"
      >
        {slides.map((slide, idx) => {
          const isSelected = slide.id === activeSlideId;
          const isDragging = dragSlideId === slide.id;
          const srcIdx = dragSlideId ? slides.findIndex((s) => s.id === dragSlideId) : -1;
          const showBarBefore =
            dragSlideId !== null && dropInsertIdx === idx && srcIdx !== idx && srcIdx !== idx - 1;
          const shouldMountThumb =
            slides.length <= 36 ||
            isSelected ||
            (idx >= visibleRange.start && idx <= visibleRange.end);
          const nextSlide = slides[idx + 1];
          const transitionOpen = nextSlide ? openTransitionSlideId === nextSlide.id : false;

          return (
            <React.Fragment key={slide.id}>
              {showBarBefore && (
                <div data-testid="deck-thumb-drop-indicator" className="deck-filmstrip-drop" />
              )}
              <div className="group/thumb relative shrink-0">
                <button
                  type="button"
                  draggable
                  data-deck-thumb-idx={idx}
                  data-testid={`deck-thumb-${slide.id}`}
                  onDragStart={(e) => {
                    dragSlideIdRef.current = slide.id;
                    setDragSlideId(slide.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', slide.id);
                  }}
                  onDragEnd={() => {
                    dragSlideIdRef.current = null;
                    dropInsertIdxRef.current = null;
                    setDragSlideId(null);
                    setDropInsertIdx(null);
                  }}
                  onClick={(e) => {
                    if (e.shiftKey) {
                      e.preventDefault();
                      const anchorIdx = slides.findIndex((s) => s.id === activeSlideId);
                      const targetIdx = slides.findIndex((s) => s.id === slide.id);
                      if (anchorIdx >= 0 && targetIdx >= 0) {
                        const lo = Math.min(anchorIdx, targetIdx);
                        const hi = Math.max(anchorIdx, targetIdx);
                        const rangeIds = slides.slice(lo, hi + 1).map((s) => s.id);
                        onSetSelectedSlideIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
                        return;
                      }
                    }
                    if (e.ctrlKey || e.metaKey) {
                      e.preventDefault();
                      onToggleSlideBulkSelect(slide.id);
                      return;
                    }
                    onSelectSlide(slide.id);
                  }}
                  aria-label={`Slide ${idx + 1}: ${slide.title || 'Untitled slide'}${slide.hidden ? ', hidden' : ''}`}
                  aria-current={isSelected}
                  data-multi-selected={selectedSlideIds.includes(slide.id)}
                  data-dragging={isDragging}
                  data-slide-hidden={Boolean(slide.hidden)}
                  className={`deck-filmstrip-slide ${selectedSlideIds.includes(slide.id) ? 'ring-2 ring-[var(--velum-accent-brand)]' : ''}`}
                >
                  <div className="rounded-[6px] overflow-hidden">
                  {shouldMountThumb ? (
                    <DeckScaledSlideThumb
                      slide={slide}
                      allScenes={allScenes}
                      canvasWidth={canvasWidth}
                      canvasHeight={canvasHeight}
                    />
                  ) : (
                    <div
                      className="w-full bg-[var(--velum-surface-muted)]"
                      style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
                      aria-hidden="true"
                    />
                  )}
                  </div>
                  <div className="mt-1 px-0.5 flex items-center justify-between gap-1 text-[11px] leading-none text-[var(--velum-ink-muted)] tabular-nums">
                    <span className={`font-semibold ${isSelected ? 'text-[var(--velum-accent-brand)]' : 'text-[var(--velum-ink-secondary)]'}`}>
                      {idx + 1}
                    </span>
                    <span className="truncate">{(slide.sceneDurationSec ?? 5).toFixed(1)}s</span>
                  </div>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Page ${idx + 1} options`}
                      onClick={(e) => e.stopPropagation()}
                      className="opacity-0 group-hover/thumb:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 absolute top-1 right-1 h-5 w-5 rounded-[5px] bg-[var(--velum-surface)]/95 shadow-xs flex items-center justify-center text-[var(--velum-ink)] cursor-pointer transition-opacity"
                    >
                      <MoreHorizontal className="w-3 h-3" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="top" className="w-44">
                    <DropdownMenuItem onSelect={() => onAddSlideAfter(slide.id)}>
                      <IconPlus size={13} />
                      <span>Add page after</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => onDuplicateSlide(slide.id)}>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Duplicate page</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => onToggleSlideHidden(slide.id)}>
                      {slide.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{slide.hidden ? 'Show page' : 'Hide page'}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={slides.length <= 1}
                      variant="destructive"
                      onSelect={() => onDeleteSlide(slide.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete page</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Canva-style inline gap pills (+ insert page & ⇄ transition picker) */}
              {nextSlide && (
                <div
                  className="deck-pages-gap group/gap"
                  data-open={transitionOpen ? 'true' : undefined}
                >
                  <button
                    type="button"
                    data-testid={`deck-gap-add-${idx}`}
                    aria-label={`Insert page between ${idx + 1} and ${idx + 2}`}
                    title="Add page here"
                    onClick={() => onAddSlideAfter(slide.id)}
                    className="deck-pages-gap-btn"
                  >
                    <Plus className="w-2.5 h-2.5" strokeWidth={2.2} />
                  </button>
                  <Popover
                    open={transitionOpen}
                    onOpenChange={(open) => setOpenTransitionSlideId(open ? nextSlide.id : null)}
                  >
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        data-testid={`deck-gap-transition-${idx}`}
                        aria-label={`Transition from page ${idx + 1} to ${idx + 2}: ${nextSlide.transition}`}
                        title={`Transition: ${nextSlide.transition}`}
                        data-active={nextSlide.transition === 'match-move' ? 'true' : undefined}
                        className="deck-pages-gap-btn"
                      >
                        <ArrowRightLeft className="w-2.5 h-2.5" strokeWidth={2} />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      side="top"
                      align="center"
                      sideOffset={8}
                      data-testid="deck-inline-transition-popover"
                      className="w-[292px] p-3 space-y-3 bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] rounded-[12px] shadow-[var(--shadow-l3)]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
                          Transition ({idx + 1} → {idx + 2})
                        </span>
                        <span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">
                          {(nextSlide.transitionDurationSec ?? 0.5).toFixed(1)}s
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-1">
                        {TRANSITION_CHOICES.map((choice) => {
                          const active = (nextSlide.transition || 'fade') === choice.id;
                          return (
                            <button
                              key={choice.id}
                              type="button"
                              data-testid={`deck-transition-opt-${choice.id}`}
                              onClick={() =>
                                onUpdateSlideTransition(
                                  nextSlide.id,
                                  choice.id,
                                  nextSlide.transitionDurationSec ?? 0.5,
                                  false
                                )
                              }
                              className={`w-full text-left px-2.5 py-1.5 rounded-[7px] flex items-center justify-between gap-2 text-[12px] cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                              }`}
                            >
                              <span className="whitespace-nowrap shrink-0">{choice.label}</span>
                              <span className="text-[10.5px] font-normal text-[var(--velum-ink-muted)] truncate text-right">
                                {choice.hint}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="space-y-1.5 pt-1 border-t border-[var(--velum-border)]">
                        <div className="flex items-center justify-between text-[11px] text-[var(--velum-ink-secondary)]">
                          <span>Duration</span>
                          <span className="tabular-nums">
                            {(nextSlide.transitionDurationSec ?? 0.5).toFixed(1)}s
                          </span>
                        </div>
                        <Slider
                          min={0.2}
                          max={2.0}
                          step={0.1}
                          value={[nextSlide.transitionDurationSec ?? 0.5]}
                          aria-label="Transition duration in seconds"
                          onValueChange={(vals) => {
                            const dur = vals[0] ?? 0.5;
                            onUpdateSlideTransition(
                              nextSlide.id,
                              nextSlide.transition || 'fade',
                              dur,
                              false
                            );
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSlideTransition(
                            nextSlide.id,
                            nextSlide.transition || 'fade',
                            nextSlide.transitionDurationSec ?? 0.5,
                            true
                          );
                          setOpenTransitionSlideId(null);
                        }}
                        className="w-full h-7 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                      >
                        Apply to all pages
                      </button>
                    </PopoverContent>
                  </Popover>
                </div>
              )}
            </React.Fragment>
          );
        })}
        {dragSlideId !== null &&
          dropInsertIdx === slides.length &&
          slides.findIndex((s) => s.id === dragSlideId) !== slides.length - 1 && (
            <div data-testid="deck-thumb-drop-indicator" className="deck-filmstrip-drop" />
          )}
        <button
          type="button"
          data-testid="deck-add-slide-btn"
          aria-label="Add slide"
          title="Add page"
          onClick={() => onAddSlideAfter(slides[slides.length - 1]?.id)}
          className="deck-pages-add-btn"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
