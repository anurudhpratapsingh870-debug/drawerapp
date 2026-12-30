import React from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import type { DeckCanvasElement } from '../../utils/deckCanvas';

export interface ImageCropOverlayProps {
  element: DeckCanvasElement;
  scale: number;
  onUpdate: (patch: Partial<DeckCanvasElement>) => void;
  onDone: () => void;
  onCancel: () => void;
}

const ASPECT_PRESETS = [
  { id: 'free', label: 'Free', ratio: null as number | null },
  { id: '16-9', label: '16:9', ratio: 16 / 9 },
  { id: '4-3', label: '4:3', ratio: 4 / 3 },
  { id: '1-1', label: '1:1', ratio: 1 },
  { id: 'circle', label: 'Circle', ratio: 1, mask: 'circle' as const },
  { id: 'arch', label: 'Arch', ratio: 4 / 5, mask: 'arch' as const },
];

/**
 * Canva x Apple Photos inline crop chrome:
 * - 52% dimmed outer bleed mask frame
 * - 8 bold white L-shaped corner brackets + edge bars
 * - 3x3 rule-of-thirds overlay grid
 * - Inline aspect ratio pill bar + Reset / Cancel / Done
 */
export function ImageCropOverlay({
  element,
  scale,
  onUpdate,
  onDone,
  onCancel,
}: ImageCropOverlayProps) {
  const s = Math.max(0.4, scale);
  const arm = Math.round(18 / s);
  const thick = Math.max(2.5, Math.round(3.5 / s));
  const barLen = Math.round(24 / s);

  const applyAspect = (ratio: number | null, mask?: DeckCanvasElement['maskShape']) => {
    const patch: Partial<DeckCanvasElement> = {};
    if (mask) patch.maskShape = mask;
    else if (element.maskShape === 'circle' || element.maskShape === 'arch') patch.maskShape = 'none';
    if (ratio) {
      const cx = element.x + element.width / 2;
      const cy = element.y + element.height / 2;
      const nextH = Math.round(element.width / ratio);
      patch.height = Math.max(48, Math.min(700, nextH));
      patch.x = Math.round(cx - element.width / 2);
      patch.y = Math.round(cy - patch.height / 2);
    }
    onUpdate(patch);
  };

  return (
    <div
      data-testid="deck-image-crop-overlay"
      className="absolute inset-0 z-[998] pointer-events-none"
    >
      {/* Dimmed outer frame via box-shadow veil */}
      <div
        className="absolute inset-0"
        style={{
          boxShadow: '0 0 0 9999px var(--deck-crop-mask)',
        }}
      />

      {/* Rule-of-thirds 3x3 grid */}
      <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
        <div className="border-r border-b border-white/45" />
        <div className="border-r border-b border-white/45" />
        <div className="border-b border-white/45" />
        <div className="border-r border-b border-white/45" />
        <div className="border-r border-b border-white/45" />
        <div className="border-b border-white/45" />
        <div className="border-r border-white/45" />
        <div className="border-r border-white/45" />
        <div />
      </div>

      {/* 4 Bold White L-Shaped Corner Brackets */}
      {[
        { pos: { top: -thick, left: -thick }, border: { borderTopWidth: thick, borderLeftWidth: thick } },
        { pos: { top: -thick, right: -thick }, border: { borderTopWidth: thick, borderRightWidth: thick } },
        { pos: { bottom: -thick, left: -thick }, border: { borderBottomWidth: thick, borderLeftWidth: thick } },
        { pos: { bottom: -thick, right: -thick }, border: { borderBottomWidth: thick, borderRightWidth: thick } },
      ].map((b, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="absolute border-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]"
          style={{
            ...b.pos,
            ...b.border,
            borderStyle: 'solid',
            width: arm,
            height: arm,
          }}
        />
      ))}

      {/* 4 White Edge Grip Bars */}
      <span aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 bg-white rounded-full shadow-sm" style={{ top: -thick / 2, width: barLen, height: thick }} />
      <span aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 bg-white rounded-full shadow-sm" style={{ bottom: -thick / 2, width: barLen, height: thick }} />
      <span aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 bg-white rounded-full shadow-sm" style={{ left: -thick / 2, width: thick, height: barLen }} />
      <span aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 bg-white rounded-full shadow-sm" style={{ right: -thick / 2, width: thick, height: barLen }} />

      {/* Inline Floating Aspect Pill Bar below crop frame */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto absolute left-1/2 -translate-x-1/2 flex items-center gap-1 px-1.5 h-9 rounded-[11px] bg-[#14171f]/95 text-white border border-white/15 shadow-xl whitespace-nowrap"
        style={{
          bottom: `${-46 / s}px`,
          transform: `translateX(-50%) scale(${Math.min(1.2, 1 / Math.max(0.55, s))})`,
          transformOrigin: 'top center',
        }}
      >
        {ASPECT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            data-testid={`deck-crop-aspect-${p.id}`}
            onClick={() => applyAspect(p.ratio, p.mask)}
            className="deck-tactile-btn h-6 px-2 rounded-[6px] text-[11px] font-medium text-white/85 hover:text-white hover:bg-white/12 cursor-pointer"
          >
            {p.label}
          </button>
        ))}
        <span className="w-px h-4 bg-white/15 mx-0.5" aria-hidden="true" />
        <button
          type="button"
          title="Reset crop & pan"
          aria-label="Reset crop"
          onClick={() => onUpdate({ cropX: 50, cropY: 50, imageZoom: 1, objectFit: 'contain', maskShape: 'none' })}
          className="deck-tactile-btn h-6 w-6 rounded-[6px] inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/12 cursor-pointer"
        >
          <RotateCcw size={12} />
        </button>
        <button
          type="button"
          title="Cancel (Esc)"
          aria-label="Cancel crop"
          onClick={onCancel}
          className="deck-tactile-btn h-6 w-6 rounded-[6px] inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/12 cursor-pointer"
        >
          <X size={13} />
        </button>
        <button
          type="button"
          data-testid="deck-crop-done-btn"
          onClick={onDone}
          className="deck-tactile-btn h-6 px-2.5 rounded-[6px] bg-[var(--velum-accent-brand)] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Check size={12} />
          <span>Done</span>
        </button>
      </div>
    </div>
  );
}
