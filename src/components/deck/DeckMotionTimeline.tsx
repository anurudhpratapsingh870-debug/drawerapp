import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Diamond,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  type DeckAudioTrack,
  type DeckCanvasElement,
  type DeckMotionCurve,
  type DeckPositionKeyframe,
  type DeckSlide,
  type DeckSlideTransition,
  getElementDisplayName,
  sampleDeckPosition,
} from '../../utils/deckEngine';
import {
  computeAudioEnvelopeGain,
  detectAudioBeatsFromBuffer,
  snapSlideDurationsToBeats,
} from '../../utils/deckAudioSync';
import { smoothMotionPoints } from '../../utils/deckMotionPaths';
import { DECK_LOCAL_AUDIO } from '../../utils/deckMediaCatalog';
import { generateDeterministicWaveformPeaks } from '../../utils/deckAudioWaveform';
import { uploadBlobToServer } from '../../services/workspaceApi';
import { BLOB_URI_PREFIX, getVaultBlob, putVaultBlob } from '../../utils/offlineVault';
import { Button, Input, Popover, PopoverContent, PopoverTrigger, Slider } from '../ui';
import { VelumSelect } from '../VelumSelect';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';
import type { SceneDocument } from '../../types/excalidraw';

const TRANSITION_OPTIONS: Array<{ id: DeckSlideTransition; label: string; hint: string }> = [
  { id: 'fade', label: 'Fade', hint: 'Smooth cross-dissolve' },
  { id: 'slide', label: 'Slide', hint: 'Directional slide' },
  { id: 'push', label: 'Push', hint: 'Linked push transition' },
  { id: 'scale', label: 'Scale', hint: 'Subtle depth zoom' },
  { id: 'match-move', label: 'Match & Move', hint: 'Interpolate matching layers' },
];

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
  audioTrack?: DeckAudioTrack | null;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onClose: () => void;
  onTogglePlay: () => void;
  onScrub: (timeSec: number) => void;
  onResetPlayhead: () => void;
  onChangeSceneDuration: (durSec: number) => void;
  onChangeTransition?: (slideId: string, transition: DeckSlideTransition) => void;
  onUpdateAudioTrack?: (track: DeckAudioTrack | null) => void;
  onSnapSlidesToBeats?: (nextSlides: DeckSlide[]) => void;
  onMagicAnimate: () => void;
  onSelectElement: (id: string) => void;
  onSelectScene?: (slideId: string) => void;
  onAddScene?: () => void;
  onUpdateElementTiming: (id: string, startSec: number, endSec: number) => void;
  onUpdateMotionPath: (id: string, path: NonNullable<DeckCanvasElement['motionPath']>) => void;
  onUpdateMotionCurve?: (id: string, curve: DeckMotionCurve | undefined) => void;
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
  audioTrack = null,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onClose,
  onTogglePlay,
  onScrub,
  onResetPlayhead,
  onChangeSceneDuration,
  onChangeTransition,
  onUpdateAudioTrack,
  onSnapSlidesToBeats,
  onMagicAnimate,
  onSelectElement,
  onSelectScene,
  onAddScene,
  onUpdateElementTiming,
  onUpdateMotionPath,
  onUpdateMotionCurve,
  onSplitElementAtPlayhead,
}: DeckMotionTimelineProps) {
  const [view, setView] = useState<'scenes' | 'layers' | 'motion' | 'audio'>('scenes');
  const [analyzingBeats, setAnalyzingBeats] = useState(false);
  const [beatStatusMsg, setBeatStatusMsg] = useState<string | null>(null);
  const [openTransitionIdx, setOpenTransitionIdx] = useState<number | null>(null);
  const [resolvedAudioSrc, setResolvedAudioSrc] = useState<string>('');
  const trackRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const synthTimerRef = useRef<number | null>(null);
  const synthCtxRef = useRef<AudioContext | null>(null);

  const duration = Math.max(1, slide.sceneDurationSec || 5);
  const totalVideoDur = useMemo(
    () =>
      allSlides.length > 0
        ? allSlides.reduce((sum, s) => sum + Math.max(1, s.sceneDurationSec || 5), 0)
        : duration,
    [allSlides, duration]
  );

  const activeSlideStartSec = useMemo(() => {
    const targetId = activeSlideId || slide.id;
    let acc = 0;
    for (const s of allSlides) {
      if (s.id === targetId) break;
      acc += Math.max(1, s.sceneDurationSec || 5);
    }
    return acc;
  }, [activeSlideId, allSlides, slide.id]);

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

  // Resolve velum-blob:// audio URLs cleanly
  useEffect(() => {
    const rawSrc = audioTrack?.src || '';
    if (!rawSrc) {
      setResolvedAudioSrc('');
      return;
    }
    if (!rawSrc.startsWith(BLOB_URI_PREFIX)) {
      setResolvedAudioSrc(rawSrc);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    void (async () => {
      const stored = await getVaultBlob(rawSrc);
      if (cancelled) return;
      if (typeof stored === 'string') {
        setResolvedAudioSrc(stored);
      } else if (stored instanceof Blob) {
        objectUrl = URL.createObjectURL(stored);
        setResolvedAudioSrc(objectUrl);
      } else {
        setResolvedAudioSrc('');
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [audioTrack?.src]);

  // Envelope-aware audio preview while timeline plays
  useEffect(() => {
    const stopSynth = () => {
      if (synthTimerRef.current !== null) {
        window.clearInterval(synthTimerRef.current);
        synthTimerRef.current = null;
      }
      if (synthCtxRef.current) {
        void synthCtxRef.current.close().catch(() => undefined);
        synthCtxRef.current = null;
      }
    };

    if (!open || !isPlaying || !audioTrack || audioTrack.muted) {
      audioElRef.current?.pause();
      stopSynth();
      return;
    }

    const absTimeSec = activeSlideStartSec + playheadSec;
    const gain = computeAudioEnvelopeGain(absTimeSec, totalVideoDur, audioTrack);

    if (audioTrack.src.startsWith('calque-synth://')) {
      audioElRef.current?.pause();
      if (synthTimerRef.current === null && typeof window !== 'undefined') {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        const preset = DECK_LOCAL_AUDIO.find((a) => a.src === audioTrack.src) || DECK_LOCAL_AUDIO[0];
        if (AudioCtx && preset?.audioPreset) {
          try {
            const ctx = new AudioCtx();
            synthCtxRef.current = ctx;
            const notes = preset.audioPreset.notesHz || [261.63, 329.63, 392.0];
            const stepMs = Math.max(250, Math.round((60 / Math.max(60, preset.audioPreset.bpm)) * 1000));
            let stepIdx = 0;
            const triggerNote = () => {
              if (!synthCtxRef.current || synthCtxRef.current.state === 'closed') return;
              const osc = ctx.createOscillator();
              const gNode = ctx.createGain();
              const curGain = Math.max(0.001, gain * 0.16);
              osc.type = 'sine';
              osc.frequency.value = notes[stepIdx % notes.length];
              gNode.gain.setValueAtTime(0.001, ctx.currentTime);
              gNode.gain.exponentialRampToValueAtTime(curGain, ctx.currentTime + 0.04);
              gNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + stepMs / 1000);
              osc.connect(gNode);
              gNode.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + stepMs / 1000 + 0.02);
              stepIdx += 1;
            };
            triggerNote();
            synthTimerRef.current = window.setInterval(triggerNote, stepMs);
          } catch {
            // ignore Web Audio autoplay restrictions in headless mode
          }
        }
      }
      return () => stopSynth();
    }

    stopSynth();
    const el = audioElRef.current;
    if (el && resolvedAudioSrc) {
      el.volume = Math.max(0, Math.min(1, gain));
      const desiredTime = (audioTrack.startOffsetSec || 0) + absTimeSec;
      if (Math.abs(el.currentTime - desiredTime) > 0.6) {
        el.currentTime = Math.max(0, desiredTime);
      }
      if (el.paused) {
        void el.play().catch(() => undefined);
      }
    }
    return undefined;
  }, [activeSlideStartSec, audioTrack, isPlaying, open, playheadSec, resolvedAudioSrc, totalVideoDur]);

  const beatTimes = useMemo(() => {
    if (!audioTrack) return [];
    if (Array.isArray(audioTrack.beatTimesSec) && audioTrack.beatTimesSec.length > 0) {
      return audioTrack.beatTimesSec;
    }
    const preset = DECK_LOCAL_AUDIO.find((a) => a.src === audioTrack.src);
    return preset?.audioPreset?.beatTimesSec || [];
  }, [audioTrack]);

  const sceneBeatTicks = useMemo(() => {
    const start = activeSlideStartSec;
    const end = start + duration;
    return beatTimes
      .filter((b) => b >= start && b <= end)
      .map((b) => Number((((b - start) / duration) * 100).toFixed(2)));
  }, [activeSlideStartSec, beatTimes, duration]);

  if (!open) return null;

  const playheadPct = Math.max(0, Math.min(100, (playheadSec / duration) * 100));
  const selected = elements.find((el) => el.id === selectedElementId);
  const path = selected?.motionPath ?? [];
  const timeSec = Number(Math.max(0, Math.min(duration, playheadSec)).toFixed(2));
  const current = path.find((point) => point.timeSec === timeSec);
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
    onUpdateMotionPath(
      selected.id,
      [...path.filter((p) => p !== current), point].sort((a, b) => a.timeSec - b.timeSec)
    );
  };

  const handleSelectAudioPreset = (src: string) => {
    if (!onUpdateAudioTrack) return;
    if (!src) {
      onUpdateAudioTrack(null);
      return;
    }
    const preset = DECK_LOCAL_AUDIO.find((a) => a.src === src);
    if (!preset) return;
    onUpdateAudioTrack({
      src: preset.src,
      title: preset.title,
      volume: audioTrack?.volume ?? 0.65,
      fadeInSec: audioTrack?.fadeInSec ?? 1,
      fadeOutSec: audioTrack?.fadeOutSec ?? 1.5,
      startOffsetSec: 0,
      trimEndSec: preset.durationSec ?? 24,
      muted: false,
      beatTimesSec: preset.audioPreset?.beatTimesSec || [],
    });
    setBeatStatusMsg(
      preset.audioPreset?.beatTimesSec?.length
        ? `Loaded ${preset.audioPreset.beatTimesSec.length} beat markers (${preset.audioPreset.bpm} BPM)`
        : null
    );
  };

  const handleUploadAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateAudioTrack) return;
    setAnalyzingBeats(true);
    setBeatStatusMsg('Analyzing audio beats…');
    try {
      const arrayBuf = await file.arrayBuffer();
      let detectedBeats: number[] = [];
      let trackDuration = 24;
      const AudioCtx =
        typeof window !== 'undefined'
          ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
          : undefined;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          trackDuration = Math.max(1, Math.round(decoded.duration * 10) / 10);
          detectedBeats = detectAudioBeatsFromBuffer(decoded);
          void ctx.close().catch(() => undefined);
        } catch {
          detectedBeats = [];
        }
      }

      if (detectedBeats.length === 0) {
        // Deterministic fallback grid at 110 BPM if browser codec fails to decode
        const step = 60 / 110;
        for (let t = 0; t < trackDuration - 0.1; t += step) {
          detectedBeats.push(Number(t.toFixed(3)));
        }
      }

      let storedSrc = '';
      if (file.size <= 9.5 * 1024 * 1024) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          const uploaded = await uploadBlobToServer({
            dataUrl,
            mimeType: file.type || 'audio/mpeg',
            fileName: file.name,
          });
          storedSrc = uploaded?.url || (await putVaultBlob(file));
        }
      }
      if (!storedSrc) {
        storedSrc = await putVaultBlob(file);
      }

      onUpdateAudioTrack({
        src: storedSrc,
        title: file.name.replace(/\.[^.]+$/, ''),
        volume: audioTrack?.volume ?? 0.7,
        fadeInSec: audioTrack?.fadeInSec ?? 1,
        fadeOutSec: audioTrack?.fadeOutSec ?? 1.5,
        startOffsetSec: 0,
        trimEndSec: trackDuration,
        muted: false,
        beatTimesSec: detectedBeats,
      });
      setBeatStatusMsg(`Detected ${detectedBeats.length} beats in "${file.name}"`);
    } finally {
      setAnalyzingBeats(false);
    }
  };

  const handleAnalyzeExistingAudio = async () => {
    if (!audioTrack || !onUpdateAudioTrack) return;
    setAnalyzingBeats(true);
    try {
      const preset = DECK_LOCAL_AUDIO.find((a) => a.src === audioTrack.src);
      if (preset?.audioPreset?.beatTimesSec?.length) {
        onUpdateAudioTrack({ ...audioTrack, beatTimesSec: preset.audioPreset.beatTimesSec });
        setBeatStatusMsg(`Synced ${preset.audioPreset.beatTimesSec.length} preset beats (${preset.audioPreset.bpm} BPM)`);
        return;
      }
      if (resolvedAudioSrc && !resolvedAudioSrc.startsWith('calque-synth://')) {
        const resp = await fetch(resolvedAudioSrc);
        const buf = await resp.arrayBuffer();
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const decoded = await ctx.decodeAudioData(buf);
          const beats = detectAudioBeatsFromBuffer(decoded);
          void ctx.close().catch(() => undefined);
          onUpdateAudioTrack({ ...audioTrack, beatTimesSec: beats });
          setBeatStatusMsg(`Detected ${beats.length} transient beats`);
          return;
        }
      }
      setBeatStatusMsg('Using existing beat grid');
    } catch {
      setBeatStatusMsg('Could not decode audio buffer — keeping existing beat markers');
    } finally {
      setAnalyzingBeats(false);
    }
  };

  const handleSnapCutsToBeats = () => {
    if (allSlides.length === 0 || beatTimes.length === 0) return;
    const snapped = snapSlideDurationsToBeats(allSlides, beatTimes);
    if (onSnapSlidesToBeats) {
      onSnapSlidesToBeats(snapped);
      setBeatStatusMsg(`Snapped ${snapped.length} scene cuts to ${beatTimes.length} beats`);
      return;
    }
    const updatedActive = snapped.find((s) => s.id === (activeSlideId || slide.id));
    if (updatedActive?.sceneDurationSec) {
      onChangeSceneDuration(updatedActive.sceneDurationSec);
      setBeatStatusMsg(`Snapped active scene to ${updatedActive.sceneDurationSec.toFixed(2)}s`);
    }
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
      {resolvedAudioSrc && !resolvedAudioSrc.startsWith('calque-synth://') && (
        <audio ref={audioElRef} src={resolvedAudioSrc} preload="metadata" className="hidden" />
      )}
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        aria-label="Upload background music file"
        onChange={handleUploadAudioFile}
        className="hidden"
      />

      {/* Transport Bar */}
      <div className="min-h-11 px-3 flex items-center justify-between gap-2 overflow-x-auto velum-thin-scroll max-sm:[&_button]:min-h-11 max-sm:[&_button]:min-w-11">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="deck-timeline-play-btn"
            aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
            onClick={onTogglePlay}
            className="h-7 w-7 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-surface)] flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity duration-150 shrink-0"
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

          {(onUndo || onRedo) && (
            <div className="hidden sm:flex items-center gap-0.5 border-r border-[var(--velum-border)] pr-1.5 mr-0.5">
              {onUndo && (
                <button
                  type="button"
                  data-testid="deck-timeline-undo-btn"
                  aria-label="Undo timeline edit"
                  disabled={!canUndo}
                  onClick={onUndo}
                  className="h-7 w-7 rounded-[6px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
              )}
              {onRedo && (
                <button
                  type="button"
                  data-testid="deck-timeline-redo-btn"
                  aria-label="Redo timeline edit"
                  disabled={!canRedo}
                  onClick={onRedo}
                  className="h-7 w-7 rounded-[6px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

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
              { id: 'audio', label: audioTrack ? 'Music ●' : 'Music', testId: 'deck-timeline-audio-tab' },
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
          {audioTrack && beatTimes.length > 0 && (onSnapSlidesToBeats || onUpdateAudioTrack) && (
            <button
              type="button"
              data-testid="deck-timeline-snap-beats-btn"
              onClick={handleSnapCutsToBeats}
              title={`Snap scene durations to ${beatTimes.length} detected musical beats`}
              className="hidden md:inline-flex h-7 px-2 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium items-center gap-1 cursor-pointer transition-colors"
            >
              <Wand2 className="w-3 h-3 text-[var(--velum-accent-brand)]" />
              <span>Snap cuts to beats</span>
            </button>
          )}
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

      {view === 'audio' ? (
        <div className="px-3 pb-3 pt-1 space-y-2.5 text-[12.5px]" data-testid="deck-timeline-audio-panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div className="w-56 max-w-full">
                <VelumSelect
                  ariaLabel="Background music track"
                  value={audioTrack?.src || ''}
                  onChange={handleSelectAudioPreset}
                  compact
                  preferUp
                  variant="inline"
                  options={[
                    { value: '', label: 'Select background music…' },
                    ...DECK_LOCAL_AUDIO.map((a) => ({
                      value: a.src,
                      label: `${a.title}`,
                    })),
                  ]}
                />
              </div>
              <Button
                variant="secondary"
                size="sm"
                data-testid="deck-audio-upload-btn"
                onClick={() => audioInputRef.current?.click()}
                disabled={!onUpdateAudioTrack || analyzingBeats}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Audio</span>
              </Button>
              {audioTrack && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="deck-audio-analyze-btn"
                    loading={analyzingBeats}
                    onClick={() => void handleAnalyzeExistingAudio()}
                    disabled={!onUpdateAudioTrack}
                  >
                    <span>Detect Beats</span>
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    data-testid="deck-audio-snap-btn"
                    onClick={handleSnapCutsToBeats}
                    disabled={beatTimes.length === 0}
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Snap cuts to beats</span>
                  </Button>
                </>
              )}
            </div>
            {audioTrack && onUpdateAudioTrack && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={audioTrack.muted ? 'Unmute background music' : 'Mute background music'}
                  onClick={() => onUpdateAudioTrack({ ...audioTrack, muted: !audioTrack.muted })}
                  className="h-7 w-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
                >
                  {audioTrack.muted ? <VolumeX className="w-3.5 h-3.5 text-[var(--velum-danger)]" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  aria-label="Remove background music"
                  onClick={() => onUpdateAudioTrack(null)}
                  className="h-7 w-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:text-[var(--velum-danger)] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {audioTrack ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-center rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-3 py-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex justify-between text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                    <span>Volume</span>
                    <span>{audioTrack.muted ? 'Muted' : `${Math.round((audioTrack.volume ?? 0.65) * 100)}%`}</span>
                  </div>
                  <Slider
                    aria-label="Background music volume"
                    min={0}
                    max={100}
                    step={5}
                    value={[Math.round((audioTrack.volume ?? 0.65) * 100)]}
                    onValueChange={([v]) =>
                      onUpdateAudioTrack?.({ ...audioTrack, volume: Math.max(0, Math.min(1, v / 100)), muted: v === 0 })
                    }
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex justify-between text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                    <span>Fade In</span>
                    <span>{(audioTrack.fadeInSec ?? 0).toFixed(1)}s</span>
                  </div>
                  <Slider
                    aria-label="Audio fade in seconds"
                    min={0}
                    max={8}
                    step={0.25}
                    value={[audioTrack.fadeInSec ?? 0]}
                    onValueChange={([v]) => onUpdateAudioTrack?.({ ...audioTrack, fadeInSec: v })}
                  />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex justify-between text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                    <span>Fade Out</span>
                    <span>{(audioTrack.fadeOutSec ?? 0).toFixed(1)}s</span>
                  </div>
                  <Slider
                    aria-label="Audio fade out seconds"
                    min={0}
                    max={8}
                    step={0.25}
                    value={[audioTrack.fadeOutSec ?? 0]}
                    onValueChange={([v]) => onUpdateAudioTrack?.({ ...audioTrack, fadeOutSec: v })}
                  />
                </div>
                <label className="space-y-0.5 text-[11px] text-[var(--velum-ink-muted)]">
                  <span>Trim Start (s)</span>
                  <Input
                    type="number"
                    min={0}
                    step={0.5}
                    aria-label="Audio trim start seconds"
                    value={audioTrack.startOffsetSec ?? 0}
                    onChange={(e) =>
                      onUpdateAudioTrack?.({
                        ...audioTrack,
                        startOffsetSec: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="!h-7 !px-2 !text-[12px] tabular-nums"
                  />
                </label>
                <label className="space-y-0.5 text-[11px] text-[var(--velum-ink-muted)]">
                  <span>Trim End (s)</span>
                  <Input
                    type="number"
                    min={1}
                    step={0.5}
                    aria-label="Audio trim end seconds"
                    value={audioTrack.trimEndSec ?? Math.round(totalVideoDur)}
                    onChange={(e) =>
                      onUpdateAudioTrack?.({
                        ...audioTrack,
                        trimEndSec: Math.max(1, Number(e.target.value) || totalVideoDur),
                      })
                    }
                    className="!h-7 !px-2 !text-[12px] tabular-nums"
                  />
                </label>
              </div>

              {/* Audio Track Bar + Beat Markers */}
              <div
                data-testid="deck-timeline-beat-track"
                className="relative h-9 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2.5 flex items-center justify-between overflow-hidden"
              >
                <div className="relative z-10 flex items-center gap-2 min-w-0">
                  <Music className="w-3.5 h-3.5 text-[var(--velum-accent-brand)] shrink-0" />
                  <span className="text-[12px] font-medium truncate">{audioTrack.title}</span>
                  <span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)] shrink-0">
                    {beatTimes.length} beats
                  </span>
                </div>
                {beatStatusMsg && (
                  <span className="relative z-10 text-[11px] text-[var(--velum-ink-secondary)] tabular-nums truncate ml-2">
                    {beatStatusMsg}
                  </span>
                )}
                {/* Deterministic Waveform Peaks + Beat Markers */}
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                  <div className="absolute inset-x-1.5 inset-y-1 flex items-center gap-[2px] opacity-25">
                    {generateDeterministicWaveformPeaks(audioTrack.src || audioTrack.title, 64).map((peak, wi) => (
                      <span
                        key={wi}
                        data-testid="deck-timeline-waveform-bar"
                        className="flex-1 rounded-full bg-[var(--velum-accent-brand)]"
                        style={{ height: `${Math.round(peak * 100)}%` }}
                      />
                    ))}
                  </div>
                  {beatTimes
                    .filter((b) => b >= 0 && b <= totalVideoDur)
                    .slice(0, 120)
                    .map((b, i) => (
                      <span
                        key={`${b}-${i}`}
                        data-testid="deck-timeline-beat-marker"
                        className="absolute top-0 bottom-0 w-[1.5px] bg-[var(--velum-accent-brand)]/35"
                        style={{ left: `${(b / Math.max(1, totalVideoDur)) * 100}%` }}
                      />
                    ))}
                  <div
                    className="absolute top-0 bottom-0 w-[2px] bg-[var(--velum-accent-brand)]"
                    style={{
                      left: `${Math.min(100, ((activeSlideStartSec + playheadSec) / Math.max(1, totalVideoDur)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-[8px] border border-dashed border-[var(--velum-border-strong)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--velum-ink-muted)]">
              <span>No background music attached. Choose a studio loop or upload an audio file for Fade &amp; Beat Sync.</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleSelectAudioPreset(DECK_LOCAL_AUDIO[0].src)}
                disabled={!onUpdateAudioTrack}
              >
                Use {DECK_LOCAL_AUDIO[0].title}
              </Button>
            </div>
          )}
        </div>
      ) : view === 'motion' ? (
        <div className="min-w-0 px-3 pb-2 text-[13px] space-y-1.5" data-testid="deck-motion-path">
          <div className="flex min-w-0 items-center gap-3">
            {elements.length > 0 && (
              <div className="w-32 shrink-0">
                <VelumSelect
                  ariaLabel="Motion layer"
                  value={selected?.id ?? ''}
                  options={[
                    { value: '', label: 'Select layer', disabled: true },
                    ...elements.map((el) => ({ value: el.id, label: getElementDisplayName(el) })),
                  ]}
                  onChange={onSelectElement}
                  compact
                  preferUp
                  variant="inline"
                />
              </div>
            )}
            <div className="min-w-0 flex-1 relative">
              <Slider
                aria-label="Motion playhead in seconds"
                min={0}
                max={duration}
                step={0.05}
                value={[timeSec]}
                onValueChange={([value]) => onScrub(value)}
              />
              <div className="absolute inset-x-2 top-1/2 pointer-events-none" aria-hidden="true">
                {path
                  .filter((point) => point.timeSec <= duration)
                  .map((point) => (
                    <Diamond
                      key={point.timeSec}
                      size={10}
                      className="absolute -translate-x-1/2 -translate-y-1/2 text-[var(--velum-accent-brand)] fill-current"
                      style={{ left: `${(point.timeSec / duration) * 100}%` }}
                    />
                  ))}
              </div>
            </div>
            <span className="tabular-nums text-[var(--velum-ink-muted)]">{duration}s</span>
          </div>
          {!selected || selected.locked ? (
            <div className="flex items-center gap-2 min-h-9 text-[var(--velum-ink-secondary)]">
              {selected?.locked
                ? 'Unlock this layer to edit its motion.'
                : elements.length
                  ? 'Select a layer to animate its position.'
                  : 'Add text or an image to create a motion path.'}
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex gap-2 items-center overflow-x-auto velum-thin-scroll py-1 whitespace-nowrap">
                {current && !isPlaying ? (
                  <>
                    {(['offsetX', 'offsetY'] as const).map((axis) => (
                      <label key={selected.id + current.timeSec + axis + current[axis]} className="flex items-center gap-1">
                        {axis === 'offsetX' ? 'X' : 'Y'}
                        <Input
                          type="number"
                          step="any"
                          aria-label={axis === 'offsetX' ? 'Horizontal offset in pixels' : 'Vertical offset in pixels'}
                          className="w-20 px-2 sm:min-h-8 h-8 tabular-nums border-transparent bg-[var(--velum-surface-muted)]"
                          defaultValue={Number(current[axis].toFixed(2))}
                          onBlur={(event) => {
                            const value = event.currentTarget.valueAsNumber;
                            if (!Number.isFinite(value)) event.currentTarget.value = String(current[axis]);
                            else if (value !== Number(current[axis].toFixed(2))) updatePosition({ [axis]: value });
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') event.currentTarget.value = String(current[axis]);
                            if (event.key === 'Enter' || event.key === 'Escape') {
                              event.stopPropagation();
                              event.currentTarget.blur();
                            }
                          }}
                        />
                      </label>
                    ))}
                    <div className="w-28 shrink-0">
                      <VelumSelect
                        ariaLabel="Easing into this keyframe"
                        variant="inline"
                        compact
                        preferUp
                        value={current.easing}
                        onChange={(easing) => updatePosition({ easing: easing as DeckPositionKeyframe['easing'] })}
                        options={[
                          { value: 'linear', label: 'Linear' },
                          { value: 'smooth', label: 'Smooth' },
                          { value: 'out', label: 'Ease out' },
                          { value: 'hold', label: 'Hold' },
                        ]}
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Remove keyframe"
                      className="max-sm:min-w-11 max-sm:min-h-11"
                      onClick={() => onUpdateMotionPath(selected.id, path.filter((point) => point !== current))}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isPlaying}
                    className="max-sm:min-h-11"
                    onClick={() => updatePosition({})}
                  >
                    <Diamond size={16} aria-hidden="true" /> Add keyframe
                  </Button>
                )}
                {!path.length && <span className="text-[var(--velum-ink-muted)]">Move the playhead, then set a position.</span>}
                {path.map((point) => (
                  <Button
                    key={point.timeSec}
                    variant="ghost"
                    size="sm"
                    className="tabular-nums max-sm:min-h-11"
                    aria-label={`Go to keyframe at ${point.timeSec} seconds`}
                    aria-pressed={point === current}
                    disabled={point.timeSec > duration}
                    onClick={() => onScrub(point.timeSec)}
                  >
                    <Diamond size={12} aria-hidden="true" className={point === current ? 'text-[var(--velum-accent-brand)] fill-current' : ''} />
                    {point.timeSec}s
                  </Button>
                ))}
              </div>

              {/* Freehand Motion Curve Status & Edit Controls */}
              {onUpdateMotionCurve && (
                <div
                  data-testid="deck-motion-curve-controls"
                  className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--velum-border)]/70 text-[12px]"
                >
                  <span className="text-[var(--velum-ink-muted)] font-medium">Motion Curve:</span>
                  {selected.motionCurve ? (
                    <>
                      <span className="tabular-nums px-2 py-0.5 rounded-[5px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]">
                        {selected.motionCurve.points.length} pts
                      </span>
                      <div className="w-28">
                        <VelumSelect
                          ariaLabel="Motion curve pacing"
                          variant="inline"
                          compact
                          preferUp
                          value={selected.motionCurve.pacing}
                          onChange={(val) =>
                            onUpdateMotionCurve(selected.id, {
                              ...selected.motionCurve!,
                              pacing: val as DeckMotionCurve['pacing'],
                            })
                          }
                          options={[
                            { value: 'smooth', label: 'Smooth' },
                            { value: 'steady', label: 'Steady' },
                          ]}
                        />
                      </div>
                      <Button
                        variant={selected.motionCurve.orientToPath ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() =>
                          onUpdateMotionCurve(selected.id, {
                            ...selected.motionCurve!,
                            orientToPath: !selected.motionCurve?.orientToPath,
                          })
                        }
                      >
                        Orient to path
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onUpdateMotionCurve(selected.id, undefined)}
                      >
                        Clear curve
                      </Button>
                    </>
                  ) : (
                    <>
                      <span className="text-[var(--velum-ink-muted)]">None</span>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          onUpdateMotionCurve(selected.id, {
                            points: smoothMotionPoints([
                              { x: 0, y: 0 },
                              { x: 110, y: -64 },
                              { x: 240, y: 0 },
                            ]),
                            pacing: 'smooth',
                            orientToPath: false,
                          })
                        }
                      >
                        Add curved arc
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ) : view === 'scenes' && allSlides.length > 0 ? (
        /* Multi-scene filmstrip + inline Transition chips + compact Music bar */
        <div className="space-y-1.5 pb-2">
          <div className="px-3 pt-2.5 flex items-center gap-1.5 overflow-x-auto velum-thin-scroll">
            {allSlides.map((sc, idx) => {
              const scDur = Math.max(1, sc.sceneDurationSec || 5);
              const active = sc.id === (activeSlideId || slide.id);
              const pxW = Math.max(116, Math.min(188, Math.round(scDur * 26)));
              const nextSlide = allSlides[idx + 1];
              const nextTransition = nextSlide?.transition || 'fade';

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
                  {nextSlide && (
                    <Popover
                      open={openTransitionIdx === idx}
                      onOpenChange={(isOpen) => setOpenTransitionIdx(isOpen ? idx : null)}
                    >
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          data-testid={`deck-timeline-transition-${idx + 1}`}
                          aria-label={`Transition to scene ${idx + 2}: ${nextTransition}`}
                          title={`Transition: ${nextTransition}${onChangeTransition ? ' (click to change)' : ''}`}
                          className={`h-6 px-1.5 min-w-6 rounded-full border flex items-center justify-center gap-1 text-[10px] font-medium shrink-0 cursor-pointer transition-colors ${
                            nextTransition === 'match-move'
                              ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                              : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)]'
                          }`}
                        >
                          <ArrowRightLeft className="w-2.5 h-2.5 shrink-0" />
                          {nextTransition === 'match-move' && <span className="hidden sm:inline">Match</span>}
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="center" side="top" className="w-52 p-1.5 space-y-0.5">
                        <div className="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          Transition to Slide {idx + 2}
                        </div>
                        {TRANSITION_OPTIONS.map((opt) => {
                          const isCurrent = nextTransition === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                onChangeTransition?.(nextSlide.id, opt.id);
                                setOpenTransitionIdx(null);
                              }}
                              disabled={!onChangeTransition}
                              className={`w-full text-left px-2 py-1.5 rounded-[6px] text-[12px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                isCurrent
                                  ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
                                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                              }`}
                            >
                              <span>{opt.label}</span>
                              <span className="text-[10.5px] text-[var(--velum-ink-muted)]">{opt.hint}</span>
                            </button>
                          );
                        })}
                      </PopoverContent>
                    </Popover>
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

          {audioTrack && (
            <div className="px-3">
              <button
                type="button"
                onClick={() => setView('audio')}
                data-testid="deck-timeline-music-strip"
                className="w-full relative h-6 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 flex items-center justify-between overflow-hidden cursor-pointer hover:border-[var(--velum-border-strong)]"
              >
                <span className="relative z-10 flex items-center gap-1.5 text-[11px] font-medium truncate">
                  <Music className="w-3 h-3 text-[var(--velum-accent-brand)] shrink-0" />
                  <span className="truncate">{audioTrack.title}</span>
                  <span className="tabular-nums text-[var(--velum-ink-muted)]">
                    · {audioTrack.muted ? 'Muted' : `${Math.round((audioTrack.volume ?? 0.65) * 100)}%`} · {beatTimes.length} beats
                  </span>
                </span>
                <span className="relative z-10 text-[10.5px] text-[var(--velum-accent-brand)] shrink-0">Edit Music</span>
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                  <div className="absolute inset-x-1 inset-y-0.5 flex items-center gap-[2px] opacity-20">
                    {generateDeterministicWaveformPeaks(audioTrack.src || audioTrack.title, 48).map((peak, wi) => (
                      <span
                        key={wi}
                        className="flex-1 rounded-full bg-[var(--velum-accent-brand)]"
                        style={{ height: `${Math.round(peak * 100)}%` }}
                      />
                    ))}
                  </div>
                  {beatTimes
                    .filter((b) => b >= 0 && b <= totalVideoDur)
                    .slice(0, 100)
                    .map((b, i) => (
                      <span
                        key={`${b}-${i}`}
                        className="absolute top-0 bottom-0 w-px bg-[var(--velum-accent-brand)]/35"
                        style={{ left: `${(b / Math.max(1, totalVideoDur)) * 100}%` }}
                      />
                    ))}
                </div>
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Per-Element Timing Bars */
        <div className="max-h-44 overflow-y-auto velum-thin-scroll px-3 py-2 space-y-1.5">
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
              {sceneBeatTicks.length > 0 && (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-4" aria-hidden="true">
                  {sceneBeatTicks.map((pct, i) => (
                    <span
                      key={`${pct}-${i}`}
                      className="absolute top-0.5 h-3 w-[1.5px] bg-[var(--velum-accent-brand)]/50"
                      style={{ left: `${pct}%` }}
                    />
                  ))}
                </div>
              )}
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
                  <span>Narration</span>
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

            {/* Background Music Track Strip */}
            {audioTrack && (
              <div className="grid grid-cols-[136px_1fr] items-center gap-2 pt-1.5 mt-1 border-t border-[var(--velum-border)]/70">
                <button
                  type="button"
                  onClick={() => setView('audio')}
                  className="text-left text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] truncate flex items-center gap-1 cursor-pointer"
                >
                  <Music className="w-3 h-3 text-[var(--velum-accent-brand)] shrink-0" />
                  <span className="truncate">{audioTrack.title}</span>
                </button>
                <div className="relative h-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] px-2 flex items-center justify-between overflow-hidden">
                  <span className="relative z-10 text-[10.5px] tabular-nums text-[var(--velum-ink-muted)]">
                    Vol {Math.round((audioTrack.volume ?? 0.65) * 100)}% · In {audioTrack.fadeInSec}s / Out {audioTrack.fadeOutSec}s
                  </span>
                  {sceneBeatTicks.map((pct, i) => (
                    <span
                      key={`${pct}-${i}`}
                      className="pointer-events-none absolute top-0 bottom-0 w-px bg-[var(--velum-accent-brand)]/40"
                      style={{ left: `${pct}%` }}
                    />
                  ))}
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
