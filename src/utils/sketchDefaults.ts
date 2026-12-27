import type { FillStyle, FontFamilyId, RoughnessLevel, StrokeStyle } from '../types/excalidraw';

/** Canonical Excalidraw stroke width steps: Thin (1), Bold (2), Extra bold (4). */
export const SKETCH_STROKE_WIDTHS = [1, 2, 4] as const;

export interface SketchFontSizePreset {
  id: 'S' | 'M' | 'L' | 'XL';
  label: string;
  size: number;
}

export const SKETCH_FONT_SIZE_PRESETS: readonly SketchFontSizePreset[] = [
  { id: 'S', label: 'Small', size: 16 },
  { id: 'M', label: 'Medium', size: 20 },
  { id: 'L', label: 'Large', size: 28 },
  { id: 'XL', label: 'Extra large', size: 36 },
];

export interface SketchFontFamilyPreset {
  id: FontFamilyId;
  label: string;
  shortLabel: string;
}

export const SKETCH_FONT_FAMILIES: readonly SketchFontFamilyPreset[] = [
  { id: 7, label: 'Studio Sans', shortLabel: 'Sans' },
  { id: 4, label: 'Editorial', shortLabel: 'Serif' },
  { id: 1, label: 'Drafting Hand', shortLabel: 'Hand' },
  { id: 3, label: 'JetBrains Mono', shortLabel: 'Mono' },
];

export interface SketchDefaultsSpec {
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: RoughnessLevel;
  roundness: boolean;
  opacity: number;
  fontFamily: FontFamilyId;
  fontSize: number;
  textAlign: 'left' | 'center' | 'right';
}

/** Calque Atelier v2.0 crisp flat drafting defaults for Trace (toggle Sketch Mode for roughness=1). */
export const SKETCH_TOOL_DEFAULTS: SketchDefaultsSpec = {
  strokeColor: '#141518',
  backgroundColor: '#FFFFFF',
  fillStyle: 'solid',
  strokeWidth: 1.5,
  strokeStyle: 'solid',
  roughness: 0,
  roundness: true,
  opacity: 100,
  fontFamily: 7,
  fontSize: 16,
  textAlign: 'center',
};

/**
 * Excalidraw adaptive corner radius & SVG path generator for RoughJS rounded rectangles.
 * Mirrors Excalidraw's adaptive radius curve: min(w, h) * 0.25 capped at 32 when roundness=true,
 * or honors an explicit borderRadius clamped safely to half the shortest edge.
 */
export function computeExcalidrawCornerRadius(
  width: number,
  height: number,
  borderRadius?: number,
  roundness?: boolean
): number {
  const w = Math.abs(width);
  const h = Math.abs(height);
  const minDim = Math.min(w, h);
  if (minDim <= 0) return 0;

  if (typeof borderRadius === 'number') {
    if (borderRadius <= 0) return 0;
    return Math.min(borderRadius, minDim / 2);
  }
  if (roundness === false) return 0;
  return Math.min(minDim * 0.25, 32);
}

/**
 * Builds an SVG path string with quadratic Bezier rounded corners suitable for roughGen.path(...).
 */
export function buildAdaptiveRoundedRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): string {
  const sx = Number.isFinite(x) ? x : 0;
  const sy = Number.isFinite(y) ? y : 0;
  const w = Number.isFinite(width) ? Math.abs(width) : 0;
  const h = Number.isFinite(height) ? Math.abs(height) : 0;
  const safeRad = Number.isFinite(radius) ? radius : 0;
  const r = Math.max(0, Math.min(safeRad, w / 2, h / 2));
  if (r <= 0.5) {
    return `M ${sx} ${sy} L ${sx + w} ${sy} L ${sx + w} ${sy + h} L ${sx} ${sy + h} Z`;
  }
  return [
    `M ${sx + r} ${sy}`,
    `L ${sx + w - r} ${sy}`,
    `Q ${sx + w} ${sy}, ${sx + w} ${sy + r}`,
    `L ${sx + w} ${sy + h - r}`,
    `Q ${sx + w} ${sy + h}, ${sx + w - r} ${sy + h}`,
    `L ${sx + r} ${sy + h}`,
    `Q ${sx} ${sy + h}, ${sx} ${sy + h - r}`,
    `L ${sx} ${sy + r}`,
    `Q ${sx} ${sy}, ${sx + r} ${sy}`,
    'Z',
  ].join(' ');
}

/**
 * Builds an SVG path string for a rounded orthogonal elbow polyline so Sketch elbow arrows
 * have clean curved corners instead of sharp 90-degree bends when roundness=true.
 */
export function buildRoundedElbowPath(
  points: readonly { x: number; y: number }[],
  maxCornerRadius = 16
): string {
  if (points.length === 0) return '';
  const safePoints = points.map((p) => ({
    x: Number.isFinite(p?.x) ? p.x : 0,
    y: Number.isFinite(p?.y) ? p.y : 0,
  }));
  if (safePoints.length <= 2 || !Number.isFinite(maxCornerRadius) || maxCornerRadius <= 0) {
    return safePoints
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');
  }

  const parts: string[] = [`M ${safePoints[0].x} ${safePoints[0].y}`];
  for (let i = 1; i < safePoints.length - 1; i++) {
    const prev = safePoints[i - 1];
    const curr = safePoints[i];
    const next = safePoints[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const len1 = Math.hypot(v1x, v1y);

    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 1 || len2 < 1) {
      parts.push(`L ${curr.x} ${curr.y}`);
      continue;
    }

    const r = Math.min(maxCornerRadius, len1 / 2, len2 / 2);
    const sx = curr.x - (v1x / len1) * r;
    const sy = curr.y - (v1y / len1) * r;
    const ex = curr.x + (v2x / len2) * r;
    const ey = curr.y + (v2y / len2) * r;

    parts.push(`L ${sx} ${sy}`);
    parts.push(`Q ${curr.x} ${curr.y}, ${ex} ${ey}`);
  }
  const last = safePoints[safePoints.length - 1];
  parts.push(`L ${last.x} ${last.y}`);
  return parts.join(' ');
}

/**
 * Generates an SVG superellipse-inspired squircle path matching Canvas 2D, SVG export, and thumbnails.
 */
export function buildSquircleSvgPath(
  x: number,
  y: number,
  width: number,
  height: number
): string {
  const w = Math.abs(width);
  const h = Math.abs(height);
  if (w <= 0 || h <= 0) return '';
  const r = Math.min(w, h) * 0.34;
  const k = r * 0.12;
  return [
    `M ${x + r} ${y}`,
    `L ${x + w - r} ${y}`,
    `C ${x + w - k} ${y}, ${x + w} ${y + k}, ${x + w} ${y + r}`,
    `L ${x + w} ${y + h - r}`,
    `C ${x + w} ${y + h - k}, ${x + w - k} ${y + h}, ${x + w - r} ${y + h}`,
    `L ${x + r} ${y + h}`,
    `C ${x + k} ${y + h}, ${x} ${y + h - k}, ${x} ${y + h - r}`,
    `L ${x} ${y + r}`,
    `C ${x} ${y + k}, ${x + k} ${y}, ${x + r} ${y}`,
    'Z',
  ].join(' ');
}

