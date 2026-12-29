import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  type DeckCanvasElement,
  type DeckSlide,
  getElementDisplayName,
} from '../../utils/deckEngine';
import { Slider } from '../ui';

interface DeckMotionTimelineProps {
  open: boolean;
  slide: DeckSlide;
  allSlides?: DeckSlide[];
  activeSlideId?: string;
  playheadSec: number;
  isPlaying: boolean;
  selectedElementId: string | null;
  onClose: () => void;
  onTogglePlay: () => void;
  onScrub: (timeSec: number) => void;
  onResetPlayhead: () => void;
  onChangeSceneDuration: (durSec: number) => void;
  onMagicAnimate: () => void;
  onSelectElement: (id: string) => void;
  onSelectScene?: (slideId: string) => void;
  onAddScene?: () => void;
  onUpdateElementTiming: (id: string, startSec: number, endSec: number) => void;
}

export function DeckMotionTimeline({
  open,
  slide,
  allSlides = [],
  activeSlideId,
  playheadSec,
  isPlaying,
  selectedElementId,
  onClose,
  onTogglePlay,
  onScrub,
  onResetPlayhead,
  onChangeSceneDuration,
  onMagicAnimate,
  onSelectElement,
  onSelectScene,
  onAddScene,
  onUpdateElementTiming,
}: DeckMotionTimelineProps) {
  const [view, setView] = useState<'scenes' | 'layers'>('scenes');
  const trackRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const duration = Math.max(1, slide.sceneDurationSec || 5);
  const totalVideoDur = useMemo(
    () => allSlides.reduce((sum, s) => sum + Math.max(1, s.sceneDurationSec || 5), 0),
    [allSlides]
  );
  const elements = useMemo(
    () =>
      [...(slide.elements || [])]
        .filter((el) => !el.hidden)
        .sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0)),
    [slide.elements]
  );

  const ticks = useMemo(() => {
    const count = Math.min(12, Math.max(4, Math.round(duration)));
    return Array.from({ length: count + 1 }, (_, i) => Number(((i / count) * duration).toFixed(1)));
  }, [duration]);

  if (!open) return null;

  const playheadPct = Math.max(0, Math.min(100, (playheadSec / duration) * 100));

  const startBarDrag = (
    e: React.PointerEvent,
    el: DeckCanvasElement,
    mode: 'move' | 'start' | 'end'
  ) => {
    e.stopPropagation();
    const trackEl = trackRefs.current[el.id];
    if (!trackEl) return;
    const rect = trackEl.getBoundingClientRect();
    const initX = e.clientX;
    const initStart = el.animation?.startSec ?? 0;
    const initEnd = el.animation?.endSec ?? duration;

    const onMove = (ev: PointerEvent) => {
      const deltaSec = ((ev.clientX - initX) / Math.max(1, rect.width)) * duration;
      let nextStart = initStart;
      let nextEnd = initEnd;
      if (mode === 'move') {
        const span = Math.max(0.3, initEnd - initStart);
        nextStart = Math.max(0, Math.min(duration - span, initStart + deltaSec));
        nextEnd = nextStart + span;
      } else if (mode === 'start') {
        nextStart = Math.max(0, Math.min(initEnd - 0.3, initStart + deltaSec));
      } else {
        nextEnd = Math.max(initStart + 0.3, Math.min(duration, initEnd + deltaSec));
      }
      onUpdateElementTiming(el.id, Number(nextStart.toFixed(2)), Number(nextEnd.toFixed(2)));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <section
      data-testid="deck-motion-timeline"
      aria-label="Motion and video timeline"
      className="shrink-0 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] select-none"
    >
      {/* Transport Bar */}
      <div className="h-10 px-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            data-testid="deck-timeline-play-btn"
            aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
            onClick={onTogglePlay}
            className="h-7 w-7 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-surface)] flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            type="button"
            aria-label="Restart scene timeline"
            onClick={onResetPlayhead}
            className="h-7 w-7 rounded-[6px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <span className="text-[12px] font-mono tabular-nums text-[var(--velum-ink-secondary)] px-1.5 whitespace-nowrap">
            {playheadSec.toFixed(1)}s / {duration.toFixed(1)}s
            {allSlides.length > 1 && <span className="hidden md:inline text-[var(--velum-ink-muted)]"> · {totalVideoDur.toFixed(1)}s total</span>}
          </span>
          <div className="hidden sm:inline-flex items-center p-0.5 rounded-[7px] bg-[var(--velum-surface-muted)] ml-2">
            {(['scenes', 'layers'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={`h-6 px-2.5 rounded-[5px] text-[11.5px] font-medium capitalize cursor-pointer transition-colors ${view === mode ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs' : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'}`}
              >
                {mode}
              </button>
            ))}
          </div>
          <label className="hidden lg:inline-flex items-center gap-1.5 text-[11.5px] text-[var(--velum-ink-muted)] ml-2">
            <span>Length</span>
            <input
              type="number"
              min={1}
              max={30}
              step={0.5}
              aria-label="Scene duration in seconds"
              value={duration}
              onChange={(e) => onChangeSceneDuration(Math.max(1, Math.min(30, Number(e.target.value) || 5)))}
              className="w-14 h-6 px-1.5 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-right tabular-nums text-[var(--velum-ink)]"
            />
            <span>s</span>
          </label>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="deck-magic-animate-btn"
            onClick={onMagicAnimate}
            className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
            <span className="hidden sm:inline">Magic Animate</span>
          </button>
          <button
            type="button"
            aria-label="Close motion timeline"
            onClick={onClose}
            className="h-7 w-7 rounded-[6px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {view === 'scenes' && allSlides.length > 0 ? (
        /* Multi-Scene Continuous Filmstrip Strip (Canva Video parity) */
        <div className="px-3 py-2.5 flex items-center gap-1.5 overflow-x-auto velum-thin-scroll">
          {allSlides.map((sc, idx) => {
            const scDur = Math.max(1, sc.sceneDurationSec || 5);
            const active = sc.id === (activeSlideId || slide.id);
            const pxW = Math.max(92, Math.min(220, Math.round(scDur * 22)));
            return (
              <React.Fragment key={sc.id}>
                <button
                  type="button"
                  onClick={() => onSelectScene?.(sc.id)}
                  className={`h-14 shrink-0 rounded-[8px] border px-2.5 py-1.5 text-left flex flex-col justify-between cursor-pointer transition-all ${
                    active
                      ? 'border-[var(--velum-accent-brand)] ring-2 ring-[var(--velum-accent-brand-soft)] bg-[var(--velum-accent-brand-soft)]/30'
                      : 'border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)]/50 hover:bg-[var(--velum-surface-muted)]'
                  }`}
                  style={{ width: `${pxW}px` }}
                >
                  <div className="flex items-center justify-between gap-1 text-[10.5px] font-medium">
                    <span className="tabular-nums text-[var(--velum-ink-muted)]">#{idx + 1}</span>
                    <span className="tabular-nums px-1.5 rounded-[4px] bg-[var(--velum-surface)] text-[var(--velum-ink)] border border-[var(--velum-border)]">
                      {scDur.toFixed(1)}s
                    </span>
                  </div>
                  <div className="text-[11.5px] font-medium text-[var(--velum-ink)] truncate">
                    {sc.title || `Scene ${idx + 1}`}
                  </div>
                </button>
                {idx < allSlides.length - 1 && (
                  <span
                    title={`Transition: ${allSlides[idx + 1].transition || 'fade'}`}
                    className="h-6 w-6 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-center text-[var(--velum-ink-muted)] shrink-0"
                  >
                    <ArrowRightLeft className="w-3 h-3" />
                  </span>
                )}
              </React.Fragment>
            );
          })}
          {onAddScene && (
            <button
              type="button"
              onClick={onAddScene}
              aria-label="Add scene"
              className="h-14 w-12 shrink-0 rounded-[8px] border border-dashed border-[var(--velum-border-strong)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        /* Per-Element Timing Bars */
        <div className="max-h-40 overflow-y-auto velum-thin-scroll px-3 py-2 space-y-1.5">
          <div className="grid grid-cols-[136px_1fr] items-center gap-2">
            <span className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] truncate">
              Layers ({elements.length})
            </span>
            <div className="relative h-6 flex flex-col justify-start">
              <Slider
                aria-label="Scrub timeline playhead"
                min={0}
                max={duration}
                step={0.05}
                value={[Math.min(duration, playheadSec)]}
                onValueChange={([v]) => { if (typeof v === 'number') onScrub(v); }}
                className="h-4"
              />
              <div className="pointer-events-none flex justify-between text-[10px] font-mono tabular-nums text-[var(--velum-ink-muted)] -mt-0.5">
                {ticks.map((t) => (
                  <span key={t}>{t}s</span>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 space-y-1">
            {elements.length === 0 ? (
              <p className="text-[12px] text-[var(--velum-ink-muted)] py-2 text-center">
                Add text, shapes, or images to animate them on the timeline.
              </p>
            ) : (
              elements.map((el) => {
                const start = el.animation?.startSec ?? 0;
                const end = el.animation?.endSec ?? duration;
                const leftPct = Math.max(0, Math.min(98, (start / duration) * 100));
                const widthPct = Math.max(4, Math.min(100 - leftPct, ((end - start) / duration) * 100));
                const isSelected = el.id === selectedElementId;
                const badge = el.animation?.enter && el.animation.enter !== 'none' ? el.animation.enter : null;

                return (
                  <div key={el.id} className="grid grid-cols-[136px_1fr] items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectElement(el.id)}
                      className={`h-6 px-2 rounded-[5px] text-left text-[11.5px] truncate cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-medium'
                          : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {getElementDisplayName(el)}
                    </button>
                    <div ref={(node) => { trackRefs.current[el.id] = node; }} className="relative h-6 rounded-[5px] bg-[var(--velum-surface-muted)]/70 overflow-hidden">
                      <div
                        onPointerDown={(e) => { onSelectElement(el.id); startBarDrag(e, el, 'move'); }}
                        className={`absolute top-0.5 bottom-0.5 rounded-[4px] flex items-center justify-between px-1.5 cursor-grab active:cursor-grabbing ${
                          isSelected
                            ? 'bg-[var(--velum-accent-brand)] text-white'
                            : 'bg-[var(--velum-ink)]/15 text-[var(--velum-ink)] border border-[var(--velum-border-strong)]'
                        }`}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      >
                        <div onPointerDown={(e) => startBarDrag(e, el, 'start')} title="Trim start" className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize" />
                        <span className="text-[10px] font-medium truncate pointer-events-none pl-1">{badge || 'static'}</span>
                        <div onPointerDown={(e) => startBarDrag(e, el, 'end')} title="Trim end" className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize" />
                      </div>
                      <div className="pointer-events-none absolute top-0 bottom-0 w-[1.5px] bg-[var(--velum-accent-brand)]" style={{ left: `${playheadPct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
