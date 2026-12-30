import type { DeckCanvasElement, DeckMotionCurve } from './deckCanvas';
import type { DeckSlide } from './deckEngine';

export interface MotionPoint {
  x: number;
  y: number;
}

export interface MatchMovePair {
  key: string;
  fromEl: DeckCanvasElement;
  toEl: DeckCanvasElement;
}

export interface MatchMoveResult {
  pairs: MatchMovePair[];
  unmatchedFrom: DeckCanvasElement[];
  unmatchedTo: DeckCanvasElement[];
}

function perpendicularDistance(pt: MotionPoint, lineStart: MotionPoint, lineEnd: MotionPoint): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const magSq = dx * dx + dy * dy;
  if (magSq <= 1e-9) {
    return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  }
  const num = Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x);
  return num / Math.sqrt(magSq);
}

function ramerDouglasPeucker(points: MotionPoint[], tolerance: number): MotionPoint[] {
  if (points.length <= 2) return points.map((p) => ({ x: p.x, y: p.y }));
  let maxDist = 0;
  let maxIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], first, last);
    if (dist > maxDist) {
      maxDist = dist;
      maxIdx = i;
    }
  }
  if (maxDist > tolerance) {
    const left = ramerDouglasPeucker(points.slice(0, maxIdx + 1), tolerance);
    const right = ramerDouglasPeucker(points.slice(maxIdx), tolerance);
    return [...left.slice(0, -1), ...right];
  }
  return [{ x: first.x, y: first.y }, { x: last.x, y: last.y }];
}

function catmullRomSample(p0: MotionPoint, p1: MotionPoint, p2: MotionPoint, p3: MotionPoint, t: number): MotionPoint {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
  const y =
    0.5 *
    (2 * p1.y +
      (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
  };
}

/**
 * Simplifies raw pointer samples with Ramer-Douglas-Peucker and applies
 * Catmull-Rom spline smoothing while preserving start and end anchors.
 */
export function smoothMotionPoints(
  points: { x: number; y: number }[],
  tolerance = 4
): { x: number; y: number }[] {
  if (!Array.isArray(points) || points.length === 0) return [];
  if (points.length === 1) return [{ x: points[0].x, y: points[0].y }];
  if (points.length === 2) {
    return [
      { x: points[0].x, y: points[0].y },
      { x: points[1].x, y: points[1].y },
    ];
  }

  const cleanTolerance = Math.max(0.5, Number.isFinite(tolerance) ? tolerance : 4);
  const simplified = ramerDouglasPeucker(points, cleanTolerance);
  if (simplified.length <= 2) {
    return simplified;
  }

  const subdivisions = 4;
  const smoothed: MotionPoint[] = [];
  for (let i = 0; i < simplified.length - 1; i++) {
    const p0 = simplified[Math.max(0, i - 1)];
    const p1 = simplified[i];
    const p2 = simplified[i + 1];
    const p3 = simplified[Math.min(simplified.length - 1, i + 2)];
    for (let s = 0; s < subdivisions; s++) {
      smoothed.push(catmullRomSample(p0, p1, p2, p3, s / subdivisions));
    }
  }
  const end = simplified[simplified.length - 1];
  smoothed.push({
    x: Math.round(end.x * 100) / 100,
    y: Math.round(end.y * 100) / 100,
  });
  return smoothed;
}

function clamp01(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(1, t));
}

function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Evaluates a freehand DeckMotionCurve at normalized progress `t` in [0, 1].
 * Supports `'steady'` (arc-length linear) and `'smooth'` (cubic S-curve) pacing
 * and optional tangent `orientToPath` rotation in degrees.
 */
export function evaluateMotionCurveAtProgress(
  curve: DeckMotionCurve,
  t: number
): { dx: number; dy: number; angleDeg: number } {
  const pts = curve?.points;
  if (!Array.isArray(pts) || pts.length === 0) {
    return { dx: 0, dy: 0, angleDeg: 0 };
  }

  const rawT = clamp01(t);
  const easedT = curve.pacing === 'smooth' ? smoothstep01(rawT) : rawT;

  if (pts.length === 1) {
    const p = pts[0];
    const dx = p.x * easedT;
    const dy = p.y * easedT;
    const angleDeg =
      curve.orientToPath && (Math.abs(p.x) > 1e-4 || Math.abs(p.y) > 1e-4)
        ? (Math.atan2(p.y, p.x) * 180) / Math.PI
        : 0;
    return { dx, dy, angleDeg };
  }

  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLengths.push(len);
    totalLen += len;
  }

  if (totalLen <= 1e-6) {
    return { dx: pts[0].x, dy: pts[0].y, angleDeg: 0 };
  }

  const targetDist = easedT * totalLen;
  let accumulated = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    if (accumulated + segLen >= targetDist || i === segLengths.length - 1) {
      const localT = segLen > 1e-6 ? clamp01((targetDist - accumulated) / segLen) : 0;
      const dx = p1.x + (p2.x - p1.x) * localT;
      const dy = p1.y + (p2.y - p1.y) * localT;
      let tx = p2.x - p1.x;
      let ty = p2.y - p1.y;
      if (Math.hypot(tx, ty) <= 1e-6) {
        const first = pts[0];
        const last = pts[pts.length - 1];
        tx = last.x - first.x;
        ty = last.y - first.y;
      }
      const angleDeg =
        curve.orientToPath && Math.hypot(tx, ty) > 1e-6
          ? (Math.atan2(ty, tx) * 180) / Math.PI
          : 0;
      return { dx, dy, angleDeg };
    }
    accumulated += segLen;
  }

  const last = pts[pts.length - 1];
  return { dx: last.x, dy: last.y, angleDeg: 0 };
}

function normalizeElementName(name?: string): string {
  return typeof name === 'string' ? name.trim().toLowerCase() : '';
}

/**
 * Pairs matching elements across two slides for Match & Move transitions.
 * Priority: explicit `matchMoveKey` -> exact `id` -> normalized `name` (same kind first, then any kind).
 */
export function computeMatchMovePairs(
  fromSlide: DeckSlide,
  toSlide: DeckSlide
): MatchMoveResult {
  const fromEls = (fromSlide?.elements || []).filter((e) => !e.hidden);
  const toEls = (toSlide?.elements || []).filter((e) => !e.hidden);

  const usedFrom = new Set<string>();
  const usedTo = new Set<string>();
  const pairs: MatchMovePair[] = [];

  // Pass 1: explicit matchMoveKey
  for (const fromEl of fromEls) {
    const key = typeof fromEl.matchMoveKey === 'string' ? fromEl.matchMoveKey.trim() : '';
    if (!key) continue;
    const match = toEls.find(
      (toEl) =>
        !usedTo.has(toEl.id) &&
        typeof toEl.matchMoveKey === 'string' &&
        toEl.matchMoveKey.trim() === key
    );
    if (match) {
      usedFrom.add(fromEl.id);
      usedTo.add(match.id);
      pairs.push({ key: `key:${key}`, fromEl, toEl: match });
    }
  }

  // Pass 2: exact id
  for (const fromEl of fromEls) {
    if (usedFrom.has(fromEl.id)) continue;
    const match = toEls.find((toEl) => !usedTo.has(toEl.id) && toEl.id === fromEl.id);
    if (match) {
      usedFrom.add(fromEl.id);
      usedTo.add(match.id);
      pairs.push({ key: `id:${fromEl.id}`, fromEl, toEl: match });
    }
  }

  // Pass 3: normalized name (prefer same kind)
  for (const fromEl of fromEls) {
    if (usedFrom.has(fromEl.id)) continue;
    const norm = normalizeElementName(fromEl.name);
    if (!norm) continue;
    const match =
      toEls.find(
        (toEl) => !usedTo.has(toEl.id) && toEl.kind === fromEl.kind && normalizeElementName(toEl.name) === norm
      ) ||
      toEls.find((toEl) => !usedTo.has(toEl.id) && normalizeElementName(toEl.name) === norm);
    if (match) {
      usedFrom.add(fromEl.id);
      usedTo.add(match.id);
      pairs.push({ key: `name:${norm}`, fromEl, toEl: match });
    }
  }

  return {
    pairs,
    unmatchedFrom: fromEls.filter((e) => !usedFrom.has(e.id)),
    unmatchedTo: toEls.filter((e) => !usedTo.has(e.id)),
  };
}

function parseHexColor(color?: string): [number, number, number] | null {
  if (typeof color !== 'string') return null;
  const trimmed = color.trim();
  const short = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (short) {
    const h = short[1];
    return [
      parseInt(h[0] + h[0], 16),
      parseInt(h[1] + h[1], 16),
      parseInt(h[2] + h[2], 16),
    ];
  }
  const full = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
  if (full) {
    const h = full[1];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  return null;
}

function lerpHexColor(fromColor: string | undefined, toColor: string | undefined, t: number): string | undefined {
  const a = parseHexColor(fromColor);
  const b = parseHexColor(toColor);
  if (!a || !b) return t < 0.5 ? fromColor : toColor;
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `#${[r, g, bl].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function shortestAngleLerp(fromDeg: number, toDeg: number, t: number): number {
  const delta = ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
  return fromDeg + delta * t;
}

/**
 * Smoothly interpolates a matched element pair between `fromEl` and `toEl` at progress `t` in [0, 1].
 */
export function interpolateMatchMoveElement(
  fromEl: DeckCanvasElement,
  toEl: DeckCanvasElement,
  t: number
): DeckCanvasElement {
  const p = smoothstep01(t);
  const base = p < 0.5 ? fromEl : toEl;
  const fromOpacity = fromEl.opacity ?? 100;
  const toOpacity = toEl.opacity ?? 100;
  const fromRadius = fromEl.borderRadius ?? 0;
  const toRadius = toEl.borderRadius ?? 0;
  const fromStrokeWidth = fromEl.strokeWidth ?? 0;
  const toStrokeWidth = toEl.strokeWidth ?? 0;

  return {
    ...base,
    id: toEl.id,
    x: Math.round(lerpNum(fromEl.x, toEl.x, p) * 100) / 100,
    y: Math.round(lerpNum(fromEl.y, toEl.y, p) * 100) / 100,
    width: Math.max(4, Math.round(lerpNum(fromEl.width, toEl.width, p) * 100) / 100),
    height: Math.max(4, Math.round(lerpNum(fromEl.height, toEl.height, p) * 100) / 100),
    rotation: Math.round(shortestAngleLerp(fromEl.rotation ?? 0, toEl.rotation ?? 0, p) * 100) / 100,
    opacity: Math.round(lerpNum(fromOpacity, toOpacity, p) * 10) / 10,
    borderRadius: Math.round(lerpNum(fromRadius, toRadius, p) * 10) / 10,
    strokeWidth: Math.round(lerpNum(fromStrokeWidth, toStrokeWidth, p) * 100) / 100,
    ...(fromEl.fontSize !== undefined && toEl.fontSize !== undefined
      ? { fontSize: Math.round(lerpNum(fromEl.fontSize, toEl.fontSize, p) * 10) / 10 }
      : {}),
    ...(fromEl.color || toEl.color
      ? { color: lerpHexColor(fromEl.color, toEl.color, p) }
      : {}),
    ...(fromEl.fill || toEl.fill
      ? { fill: lerpHexColor(fromEl.fill, toEl.fill, p) }
      : {}),
    ...(fromEl.stroke || toEl.stroke
      ? { stroke: lerpHexColor(fromEl.stroke, toEl.stroke, p) }
      : {}),
  };
}
