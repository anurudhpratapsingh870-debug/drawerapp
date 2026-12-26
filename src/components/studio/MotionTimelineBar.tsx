import React from 'react';
import type {
  CanvaMotionPresetId,
  ExcalidrawElement,
  MotionKeyframe,
  MotionTrackConfig,
} from '../../types/excalidraw';
import {
  CANVA_MOTION_PRESETS,
  exportElementsToCssKeyframes,
  exportElementsToLottieJson,
  sampleMotionTransformAtTime,
} from '../../utils/creativeVectorEngine';
import { IconClose, IconPlay } from '../icons/VelumIcons';
import { Select } from '@/src/components/ui';

export interface MotionTimelineBarProps {
  open: boolean;
  onClose: () => void;
  elements: ExcalidrawElement[];
  selectedElements: ExcalidrawElement[];
  playheadMs: number;
  isPlaying: boolean;
  durationMs?: number;
  onScrub: (timeMs: number) => void;
  onTogglePlay: () => void;
  onPatchMotionTrack: (track: MotionTrackConfig) => void;
  boardTitle?: string;
}

export function MotionTimelineBar({
  open,
  onClose,
  elements,
  selectedElements,
  playheadMs,
  isPlaying,
  durationMs = 5000,
  onScrub,
  onTogglePlay,
  onPatchMotionTrack,
  boardTitle = 'Calque Motion',
}: MotionTimelineBarProps) {
  if (!open) return null;

  const primary = selectedElements[0] || null;
  const activeTrack: MotionTrackConfig = primary?.motionTrack || {
    preset: 'none',
    durationMs: 750,
    delayMs: 0,
    easing: 'ease-out',
    loop: false,
    keyframes: [],
  };

  const handleSelectPreset = (preset: CanvaMotionPresetId) => {
    const spec = CANVA_MOTION_PRESETS.find((p) => p.id === preset);
    onPatchMotionTrack({
      ...activeTrack,
      preset,
      durationMs: spec?.defaultDurationMs || activeTrack.durationMs || 750,
      loop: preset === 'pulse' || preset === 'float',
    });
  };

  const handleAddKeyframeAtPlayhead = () => {
    const existing = activeTrack.keyframes || [];
    const snapped = Math.round(playheadMs / 50) * 50;
    const sampled = sampleMotionTransformAtTime(activeTrack, snapped);
    const nextFrame: MotionKeyframe = {
      id: `kf_${Date.now().toString(36)}`,
      timeMs: snapped,
      xOffset: Math.round(sampled.offsetX),
      yOffset: Math.round(sampled.offsetY),
      scale: Number(sampled.scale.toFixed(2)),
      opacity: Math.round(sampled.opacityPct),
      rotationDeg: Math.round(sampled.rotationDeg),
    };
    const merged = [
      ...existing.filter((k) => Math.abs(k.timeMs - snapped) > 40),
      nextFrame,
    ].sort((a, b) => a.timeMs - b.timeMs);

    onPatchMotionTrack({
      ...activeTrack,
      keyframes: merged,
    });
  };

  const handleDownloadLottie = () => {
    const json = exportElementsToLottieJson(elements, boardTitle, durationMs);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${boardTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque'}-lottie.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyCss = () => {
    const css = exportElementsToCssKeyframes(elements);
    navigator.clipboard?.writeText(css);
  };

  return (
    <section
      data-testid="motion-timeline-bar"
      aria-label="Motion Keyframe Timeline"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed left-1/2 -translate-x-1/2 bottom-14 sm:bottom-16 z-35 w-[min(56rem,calc(100vw-1.5rem))] rounded-[14px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[0_14px_38px_rgba(15,23,42,0.2)] px-3.5 py-2.5 space-y-2 text-[var(--velum-ink)]"
    >
      {/* Top transport & presets */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="motion-play-toggle"
            onClick={onTogglePlay}
            className={`h-7.5 px-3 rounded-[8px] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              isPlaying
                ? 'bg-amber-500 text-white'
                : 'bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)]'
            }`}
          >
            <IconPlay size={12} />
            <span>{isPlaying ? 'Pause' : 'Play Motion'}</span>
          </button>
          <span className="font-mono-tabular text-[11.5px] font-semibold px-2 py-1 rounded-[6px] bg-[var(--velum-surface-muted)]">
            {(playheadMs / 1000).toFixed(2)}s / {(durationMs / 1000).toFixed(1)}s
          </span>
          {primary && (
            <button
              type="button"
              data-testid="motion-add-keyframe-btn"
              onClick={handleAddKeyframeAtPlayhead}
              className="h-7 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
            >
              + Keyframe
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleDownloadLottie}
            className="h-7 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold cursor-pointer"
          >
            Export Lottie
          </button>
          <button
            type="button"
            onClick={handleCopyCss}
            className="h-7 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold cursor-pointer"
          >
            Copy CSS
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Motion Timeline"
            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose size={13} />
          </button>
        </div>
      </div>

      {/* Scrubber track + keyframe markers */}
      <div className="relative pt-1 pb-0.5">
        <input
          type="range"
          aria-label="Motion Timeline Playhead"
          min={0}
          max={durationMs}
          step={25}
          value={Math.min(durationMs, playheadMs)}
          onChange={(e) => onScrub(Number(e.target.value))}
          className="velum-slider w-full"
        />
        {(activeTrack.keyframes || []).length > 0 && (
          <div className="relative h-2.5 mt-0.5">
            {(activeTrack.keyframes || []).map((kf) => (
              <span
                key={kf.id}
                title={`Keyframe @ ${(kf.timeMs / 1000).toFixed(2)}s`}
                style={{ left: `${Math.min(99, (kf.timeMs / durationMs) * 100)}%` }}
                className="absolute top-0 -translate-x-1/2 w-2 h-2 rotate-45 bg-[var(--velum-accent)]"
              />
            ))}
          </div>
        )}
      </div>

      {/* Selected Layer Animation Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--velum-border)]">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] mr-1">
            {primary ? 'Preset:' : 'Select a layer to animate:'}
          </span>
          {CANVA_MOTION_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={!primary}
              onClick={() => handleSelectPreset(p.id)}
              className={`h-6.5 px-2 rounded-[6px] border text-[11px] font-semibold cursor-pointer disabled:opacity-40 ${
                activeTrack.preset === p.id
                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {primary && (
          <div className="flex items-center gap-1.5 text-[11px]">
            <div className="inline-flex items-center gap-1.5">
              <span className="text-[var(--velum-ink-muted)]">Ease</span>
              <Select
                ariaLabel="Motion easing"
                value={activeTrack.easing}
                onChange={(val) =>
                  onPatchMotionTrack({
                    ...activeTrack,
                    easing: val as MotionTrackConfig['easing'],
                  })
                }
                compact
                preferUp
                className="w-[112px]"
                options={[
                  { value: 'ease-out', label: 'Ease Out' },
                  { value: 'cubic-spring', label: 'Spring' },
                  { value: 'ease-in-out', label: 'Smooth' },
                  { value: 'linear', label: 'Linear' },
                ]}
              />
            </div>
            <label className="inline-flex items-center gap-1">
              <span className="text-[var(--velum-ink-muted)]">Delay</span>
              <input
                type="number"
                min={0}
                max={4000}
                step={50}
                aria-label="Delay ms"
                value={activeTrack.delayMs}
                onChange={(e) =>
                  onPatchMotionTrack({
                    ...activeTrack,
                    delayMs: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-14 h-6.5 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono-tabular text-[11px]"
              />
            </label>
          </div>
        )}
      </div>
    </section>
  );
}
