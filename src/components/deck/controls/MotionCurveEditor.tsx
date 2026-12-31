import React, { useRef } from 'react';

export interface MotionCurvePreset {
  id: string;
  label: string;
  points: [number, number, number, number];
}

export const MOTION_CURVE_PRESETS: MotionCurvePreset[] = [
  { id: 'linear', label: 'Linear', points: [0, 0, 1, 1] },
  { id: 'ease-out', label: 'Ease out', points: [0.23, 1, 0.32, 1] },
  { id: 'ease-in-out', label: 'Smooth', points: [0.65, 0, 0.35, 1] },
  { id: 'spring', label: 'Crisp', points: [0.34, 1.56, 0.64, 1] },
];

export interface MotionCurveEditorProps {
  value: [number, number, number, number];
  onChange: (next: [number, number, number, number]) => void;
  onSelectPreset?: (presetId: string) => void;
}

/**
 * Interactive SVG Cubic-Bezier easing curve editor inspired by Framer, Jitter, and Rive.
 */
export function MotionCurveEditor({ value, onChange, onSelectPreset }: MotionCurveEditorProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [x1, y1, x2, y2] = value;

  const size = 116;
  const pad = 16;
  const span = size - pad * 2;
  const toSvg = (x: number, y: number) => ({
    sx: pad + x * span,
    sy: size - pad - y * span,
  });

  const startDrag = (idx: 1 | 2) => (e: React.PointerEvent<SVGCircleElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const move = (ev: PointerEvent) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left - pad) / span));
      const ny = Math.max(-0.4, Math.min(1.6, 1 - (ev.clientY - rect.top - pad) / span));
      const rx = Math.round(nx * 100) / 100;
      const ry = Math.round(ny * 100) / 100;
      if (idx === 1) onChange([rx, ry, x2, y2]);
      else onChange([x1, y1, rx, ry]);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const p0 = toSvg(0, 0);
  const p1 = toSvg(x1, y1);
  const p2 = toSvg(x2, y2);
  const p3 = toSvg(1, 1);

  return (
    <div className="flex items-start gap-2.5 pt-1">
      <svg
        ref={svgRef}
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-label="Easing curve graph"
        onDoubleClick={() => onChange([0.23, 1, 0.32, 1])}
        shapeRendering="geometricPrecision"
        className="shrink-0 rounded-[7px] bg-[var(--velum-surface-muted)]/55 border border-[var(--velum-border)] select-none cursor-crosshair"
      >
        <title>Double-click to reset to Ease out</title>
        <line x1={p0.sx} y1={p0.sy} x2={p3.sx} y2={p3.sy} stroke="var(--velum-border-strong)" strokeWidth="1" strokeDasharray="2.5 2.5" />
        <line x1={p0.sx} y1={p0.sy} x2={p1.sx} y2={p1.sy} stroke="var(--velum-accent-brand)" strokeOpacity="0.55" strokeWidth="1.25" />
        <line x1={p3.sx} y1={p3.sy} x2={p2.sx} y2={p2.sy} stroke="var(--velum-accent-brand)" strokeOpacity="0.55" strokeWidth="1.25" />
        <path
          d={`M ${p0.sx} ${p0.sy} C ${p1.sx} ${p1.sy}, ${p2.sx} ${p2.sy}, ${p3.sx} ${p3.sy}`}
          fill="none"
          stroke="var(--velum-accent-brand)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx={p0.sx} cy={p0.sy} r="3" fill="var(--velum-ink-muted)" />
        <circle cx={p3.sx} cy={p3.sy} r="3" fill="var(--velum-ink-muted)" />
        <circle
          cx={p1.sx}
          cy={p1.sy}
          r="5.5"
          fill="#ffffff"
          stroke="var(--velum-accent-brand)"
          strokeWidth="2"
          onPointerDown={startDrag(1)}
          className="cursor-grab active:cursor-grabbing"
        />
        <circle
          cx={p2.sx}
          cy={p2.sy}
          r="5.5"
          fill="#ffffff"
          stroke="var(--velum-accent-brand)"
          strokeWidth="2"
          onPointerDown={startDrag(2)}
          className="cursor-grab active:cursor-grabbing"
        />
      </svg>
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="grid grid-cols-2 gap-1">
          {MOTION_CURVE_PRESETS.map((preset) => {
            const active = preset.points.every((v, i) => Math.abs(v - value[i]) < 0.02);
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`deck-ease-preset-${preset.id}`}
                onClick={() => {
                  onChange(preset.points);
                  onSelectPreset?.(preset.id);
                }}
                className={`deck-tactile-btn h-6 px-1.5 rounded-[5px] text-[11px] font-medium cursor-pointer truncate ${
                  active
                    ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] ring-1 ring-[var(--velum-accent-brand)]/35'
                    : 'bg-[var(--velum-surface-muted)]/75 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-4 gap-1" aria-label="Cubic bezier values">
          {([
            { label: 'x1', idx: 0 as const, min: 0, max: 1 },
            { label: 'y1', idx: 1 as const, min: -0.4, max: 1.6 },
            { label: 'x2', idx: 2 as const, min: 0, max: 1 },
            { label: 'y2', idx: 3 as const, min: -0.4, max: 1.6 },
          ]).map((field) => (
            <label key={field.label} className="space-y-0.5 min-w-0">
              <span className="block text-[10px] text-[var(--text-3,var(--velum-ink-muted))] text-center uppercase">
                {field.label}
              </span>
              <input
                type="number"
                step={0.05}
                min={field.min}
                max={field.max}
                aria-label={`Easing ${field.label}`}
                value={Number(value[field.idx].toFixed(2))}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (!Number.isFinite(n)) return;
                  const clamped = Math.max(field.min, Math.min(field.max, Math.round(n * 100) / 100));
                  const next = [...value] as [number, number, number, number];
                  next[field.idx] = clamped;
                  onChange(next);
                }}
                className="w-full h-6 px-1 rounded-[5px] bg-[var(--bg-field,var(--velum-surface-muted))] text-[10.5px] font-mono tabular-nums text-center text-[var(--text-1,var(--velum-ink))] border border-transparent focus:border-[var(--accent-text,var(--velum-accent-brand))] focus:outline-none"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
