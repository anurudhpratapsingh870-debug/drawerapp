import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Diamond,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  type DeckCanvasElement,
  type DeckPositionKeyframe,
  type DeckSlide,
  getElementDisplayName,
  sampleDeckPosition,
} from '../../utils/deckEngine';
import { Button, Input, Slider } from '../ui';
import { VelumSelect } from '../VelumSelect';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';
import type { SceneDocument } from '../../types/excalidraw';

interface DeckMotionTimelineProps {
  open: boolean;
  slide: DeckSlide;
  allSlides?: DeckSlide[];
  allScenes?: SceneDocument[];
  canvasWidth?: number;
  canvasHeight?: number;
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
  onUpdateMotionPath: (id: string, path: NonNullable<DeckCanvasElement['motionPath']>) => void;
  onSplitElementAtPlayhead?: (id: string, timeSec: number) => void;
}

export function DeckMotionTimeline({
  open,
  slide,
  allSlides = [],
  allScenes = [],
  canvasWidth = 1280,
  canvasHeight = 720,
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
  onUpdateMotionPath,
  onSplitElementAtPlayhead,
}: DeckMotionTimelineProps) {
  const [view, setView] = useState<'scenes' | 'layers' | 'motion'>('scenes');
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
  const selected = elements.find(el => el.id === selectedElementId);
  const path = selected?.motionPath ?? [];
  const timeSec = Number(Math.max(0, Math.min(duration, playheadSec)).toFixed(2));
  const current = path.find(point => point.timeSec === timeSec);
  const blocked = !selected || selected.locked || isPlaying;
  const updatePosition = (patch: Partial<DeckPositionKeyframe>) => {
    if (!selected || blocked) return;
    const point: DeckPositionKeyframe = {
      easing: 'smooth',
      ...sampleDeckPosition(path, timeSec),
      ...current,
      ...patch,
      timeSec,
    };
    onUpdateMotionPath(selected.id, [...path.filter(p => p !== current), point].sort((a, b) => a.timeSec - b.timeSec));
  };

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
      className="min-w-0 max-w-full shrink-0 border-t border-[var(--velum-border)] bg-[var(--velum-surface-elevated)] text-[var(--velum-ink)] select-none"
    >
      {/* Transport Bar */}
      <div className="min-h-11 px-3 flex items-center justify-between gap-2 overflow-x-auto velum-thin-scroll max-sm:[&_button]:min-h-11 max-sm:[&_button]:min-w-11">
        <div className="flex items-center gap-1.5 shrink-0">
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
            {playheadSec.toFixed(2)}s<span className="hidden sm:inline"> / {duration.toFixed(1)}s</span>
            {allSlides.length > 1 && <span className="hidden md:inline text-[var(--velum-ink-muted)]"> · {totalVideoDur.toFixed(1)}s total</span>}
          </span>
          <StudioSegmentedControl
            ariaLabel="Timeline view"
            size="sm"
            value={view}
            onChange={setView}
            className="max-sm:!h-11 max-sm:!p-0"
            options={[
              { id: 'scenes', label: 'Scenes' },
              { id: 'layers', label: 'Layers' },
              { id: 'motion', label: 'Motion', testId: 'deck-motion-path-tab' },
            ]}
          />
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
          {onSplitElementAtPlayhead && selected && !selected.locked && (() => {
            const st = selected.animation?.startSec ?? 0;
            const en = selected.animation?.endSec ?? duration;
            const canSplit = timeSec > st + 0.3 && timeSec < en - 0.3;
            return (
              <button
                type="button"
                data-testid="deck-timeline-split-btn"
                disabled={!canSplit}
                title={canSplit ? `Split "${getElementDisplayName(selected)}" at ${timeSec.toFixed(1)}s` : 'Scrub playhead inside selected clip to split'}
                onClick={() => onSplitElementAtPlayhead(selected.id, timeSec)}
                className="h-7 px-2 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Split</span>
              </button>
            );
          })()}
          <button
            type="button"
            data-testid="deck-magic-animate-btn"
            aria-label="Magic Animate"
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

      {view === 'motion' ? (
        <div className="min-w-0 px-3 pb-2 text-[13px] space-y-1" data-testid="deck-motion-path">
          <div className="flex min-w-0 items-center gap-3">
            {elements.length > 0 && (
              <div className="w-32 shrink-0">
                <VelumSelect
                  ariaLabel="Motion layer"
                  value={selected?.id ?? ''}
                  options={[
                    { value: '', label: 'Select layer', disabled: true },
                    ...elements.map(el => ({ value: el.id, label: getElementDisplayName(el) })),
                  ]}
                  onChange={onSelectElement}
                  compact preferUp variant="inline"
                />
              </div>
            )}
            <div className="min-w-0 flex-1 relative">
              <Slider aria-label="Motion playhead in seconds" min={0} max={duration} step={0.05}
                value={[timeSec]} onValueChange={([value]) => onScrub(value)} />
              <div className="absolute inset-x-2 top-1/2 pointer-events-none" aria-hidden="true">
                {path.filter(point => point.timeSec <= duration).map(point => (
                  <Diamond key={point.timeSec} size={10} className="absolute -translate-x-1/2 -translate-y-1/2 text-[var(--velum-accent-ink)] fill-current"
                    style={{ left: (point.timeSec / duration) * 100 + '%' }} />
                ))}
              </div>
            </div>
            <span className="tabular-nums text-[var(--velum-ink-muted)]">{duration}s</span>
          </div>
          {!selected || selected.locked ? (
            <div className="flex items-center gap-2 min-h-9 text-[var(--velum-ink-secondary)]">
              {selected?.locked ? 'Unlock this layer to edit its motion.' : elements.length ? 'Select a layer to animate its position.' : 'Add text or an image to create a motion path.'}
            </div>
          ) : (
            <div className="flex gap-2 items-center overflow-x-auto velum-thin-scroll py-1 whitespace-nowrap">
              {current && !isPlaying ? (
                <>
                  {(['offsetX', 'offsetY'] as const).map(axis => (
                    <label key={selected.id + current.timeSec + axis + current[axis]} className="flex items-center gap-1">
                      {axis === 'offsetX' ? 'X' : 'Y'}
                      <Input type="number" step="any" aria-label={axis === 'offsetX' ? 'Horizontal offset in pixels' : 'Vertical offset in pixels'}
                        className="w-20 px-2 sm:min-h-8 h-8 tabular-nums border-transparent bg-[var(--velum-surface-muted)]"
                        defaultValue={Number(current[axis].toFixed(2))}
                        onBlur={event => {
                          const value = event.currentTarget.valueAsNumber;
                          if (!Number.isFinite(value)) event.currentTarget.value = String(current[axis]);
                          else if (value !== Number(current[axis].toFixed(2))) updatePosition({ [axis]: value });
                        }}
                        onKeyDown={event => {
                          if (event.key === 'Escape') event.currentTarget.value = String(current[axis]);
                          if (event.key === 'Enter' || event.key === 'Escape') {
                            event.stopPropagation();
                            event.currentTarget.blur();
                          }
                        }} />
                    </label>
                  ))}
                  <div className="w-28 shrink-0">
                    <VelumSelect ariaLabel="Easing into this keyframe" variant="inline" compact preferUp
                      value={current.easing} onChange={easing => updatePosition({ easing: easing as DeckPositionKeyframe['easing'] })}
                      options={[
                        { value: 'linear', label: 'Linear' }, { value: 'smooth', label: 'Smooth' },
                        { value: 'out', label: 'Ease out' }, { value: 'hold', label: 'Hold' },
                      ]} />
                  </div>
                  <Button variant="ghost" size="sm" aria-label="Remove keyframe" className="max-sm:min-w-11 max-sm:min-h-11"
                    onClick={() => onUpdateMotionPath(selected.id, path.filter(point => point !== current))}>
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                </>
              ) : (
                <Button variant="secondary" size="sm" disabled={isPlaying} className="max-sm:min-h-11"
                  onClick={() => updatePosition({})}>
                  <Diamond size={16} aria-hidden="true" /> Add keyframe
                </Button>
              )}
              {!path.length && <span className="text-[var(--velum-ink-muted)]">Move the playhead, then set a position.</span>}
              {path.map(point => (
                <Button key={point.timeSec} variant="ghost" size="sm" className="tabular-nums max-sm:min-h-11"
                  aria-label={'Go to keyframe at ' + point.timeSec + ' seconds'} aria-pressed={point === current}
                  disabled={point.timeSec > duration}
                  onClick={() => onScrub(point.timeSec)}>
                  <Diamond size={12} aria-hidden="true" className={point === current ? 'text-[var(--velum-accent-ink)] fill-current' : ''} />
                  {point.timeSec}s
                </Button>
              ))}
            </div>
          )}
        </div>
      ) : view === 'scenes' && allSlides.length > 0 ? (
        /* Canva-grade visual multi-scene filmstrip strip */
        <div className="px-3 py-2.5 flex items-center gap-1.5 overflow-x-auto velum-thin-scroll">
          {allSlides.map((sc, idx) => {
            const scDur = Math.max(1, sc.sceneDurationSec || 5);
            const active = sc.id === (activeSlideId || slide.id);
            const pxW = Math.max(116, Math.min(188, Math.round(scDur * 26)));
            return (
              <React.Fragment key={sc.id}>
                <button
                  type="button"
                  data-testid={`deck-timeline-scene-${idx + 1}`}
                  aria-label={`Scene ${idx + 1}: ${sc.title || 'Untitled'}, ${scDur.toFixed(1)} seconds`}
                  aria-current={active ? 'true' : undefined}
                  onClick={() => onSelectScene?.(sc.id)}
                  className={`group relative h-[68px] shrink-0 rounded-[8px] overflow-hidden border bg-[var(--velum-surface)] cursor-pointer transition-all duration-150 ${
                    active
                      ? 'border-[var(--velum-accent-brand)] ring-2 ring-[var(--velum-accent-brand-soft)] shadow-xs'
                      : 'border-[var(--velum-border-strong)] hover:border-[var(--velum-ink-muted)]'
                  }`}
                  style={{ width: `${pxW}px` }}
                >
                  <DeckScaledSlideThumb
                    slide={sc}
                    allScenes={allScenes}
                    canvasWidth={canvasWidth}
                    canvasHeight={canvasHeight}
                    className="!aspect-auto !h-full !w-full"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-black/55 to-transparent flex items-end justify-between px-1.5 pb-1">
                    <span className="tabular-nums text-[10px] font-semibold leading-none px-1 py-0.5 rounded-[4px] bg-black/60 text-white">
                      {idx + 1}
                    </span>
                    <span className="tabular-nums text-[10px] font-medium leading-none px-1.5 py-0.5 rounded-[4px] bg-black/60 text-white">
                      {scDur.toFixed(1)}s
                    </span>
                  </div>
                </button>
                {idx < allSlides.length - 1 && (
                  <span
                    title={`Transition: ${allSlides[idx + 1].transition || 'fade'}`}
                    className="h-6 w-6 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-center text-[var(--velum-ink-muted)] shrink-0 shadow-2xs"
                  >
                    <ArrowRightLeft className="w-2.5 h-2.5" />
                  </span>
                )}
              </React.Fragment>
            );
          })}
          {onAddScene && (
            <button
              type="button"
              onClick={onAddScene}
              aria-label="Add page"
              title="Add page"
              className="h-[68px] w-16 shrink-0 rounded-[8px] border border-dashed border-[var(--velum-border-strong)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:border-[var(--velum-accent-brand)] hover:bg-[var(--velum-surface-muted)] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span className="text-[10px] font-medium">Add</span>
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

            {/* Audio Narration Waveform Track */}
            {slide.narration && (
              <div className="grid grid-cols-[136px_1fr] items-center gap-2 pt-1.5 mt-1 border-t border-[var(--velum-border)]/70">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] truncate flex items-center gap-1">
                  <span>Audio</span>
                  <span className="tabular-nums opacity-75">({Math.round(slide.narration.durationSec || 0)}s)</span>
                </span>
                <div className="relative h-7 rounded-[6px] border border-[var(--velum-accent-brand)]/30 bg-[var(--velum-accent-brand-soft)]/50 px-2 flex items-center gap-[3px] overflow-hidden">
                  {Array.from({ length: 48 }, (_, i) => {
                    const seed = Math.abs(Math.sin((i + 1) * 1.37 + (slide.narration?.durationSec || 5)));
                    const barH = Math.max(20, Math.round(22 + seed * 72));
                    return (
                      <span
                        key={`wf-${i}`}
                        className="flex-1 min-w-[2px] rounded-full bg-[var(--velum-accent-brand)]/75"
                        style={{ height: `${barH}%` }}
                      />
                    );
                  })}
                  <div className="pointer-events-none absolute top-0 bottom-0 w-[1.5px] bg-[var(--velum-accent-brand)]" style={{ left: `${playheadPct}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
