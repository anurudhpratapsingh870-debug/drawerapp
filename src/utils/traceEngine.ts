/**
 * Calque Trace Engine
 * Pure deterministic algorithms for:
 *  - Freehand ink stabilization (RDP + weighted moving smoothing)
 *  - Variable-width calligraphic & chisel-nib outline generation
 *  - Expanded hand-drawn shape recognition & batch diagram beautification
 *  - Raster edge-contour vectorization (Sobel / luma threshold -> freedraw ink paths)
 *  - SVG & OOXML PowerPoint vector freedraw exporters
 *  - Onion-skin tracing paper underlay creation
 */

import { ExcalidrawElement, Point } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';
import { recognizeHandDrawnShape, RecognizedShapeResult } from './canvasProEngine';
import {
  simplifyPolylineRDP,
  stabilizeStrokePoints,
  computeChiselInkOutline,
  freedrawToSvgFragment,
  freedrawToPptxShapeXml,
  sanitizeSvgColor,
} from './traceInkGeometry';

export {
  simplifyPolylineRDP,
  stabilizeStrokePoints,
  computeChiselInkOutline,
  freedrawToSvgFragment,
  freedrawToPptxShapeXml,
  sanitizeSvgColor,
};

export type EnhancedShapeKind =
  | RecognizedShapeResult['kind']
  | 'line'
  | 'pill'
  | 'star'
  | 'cloud'
  | 'hexagon'
  | 'double-arrow';

export interface EnhancedRecognizedShape {
  kind: EnhancedShapeKind;
  label: string;
  confidence: number;
  element: ExcalidrawElement;
}

// ---------------------------------------------------------------------------
// 3. Expanded Ink-to-Shape & Batch Diagram Beautification
// ---------------------------------------------------------------------------

/**
 * Recognizes a wide set of hand-drawn ink strokes:
 * - Arrow & Straight Line (open strokes)
 * - Circle / Ellipse, Rectangle, Pill/Capsule, Diamond, Triangle, Star, Cloud
 */
export function recognizeHandDrawnShapeEnhanced(
  el: ExcalidrawElement
): EnhancedRecognizedShape | null {
  if (el.type !== 'freedraw' || el.isHighlighter || !el.points || el.points.length < 4) {
    return null;
  }

  const worldPts = el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }));
  const xs = worldPts.map((p) => p.x);
  const ys = worldPts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = maxX - minX;
  const h = maxY - minY;
  const diag = Math.hypot(w, h);
  if (diag < 32) return null;

  let pathLen = 0;
  for (let i = 1; i < worldPts.length; i++) {
    pathLen += Math.hypot(worldPts[i].x - worldPts[i - 1].x, worldPts[i].y - worldPts[i - 1].y);
  }
  const start = worldPts[0];
  const end = worldPts[worldPts.length - 1];
  const startEndDist = Math.hypot(end.x - start.x, end.y - start.y);

  // Open near-straight stroke -> check if straight line or double-ended arrow
  if (startEndDist > diag * 0.78 && pathLen / Math.max(1, startEndDist) < 1.15) {
    // Snap near-horizontal or near-vertical lines cleanly within 7 degrees
    let sx = Math.round(start.x);
    let sy = Math.round(start.y);
    let ex = Math.round(end.x);
    let ey = Math.round(end.y);
    const dx = ex - sx;
    const dy = ey - sy;
    if (Math.abs(dy) < Math.abs(dx) * 0.12) ey = sy;
    else if (Math.abs(dx) < Math.abs(dy) * 0.12) ex = sx;

    return {
      kind: 'line',
      label: 'Line',
      confidence: 0.92,
      element: createExcalidrawElement({
        type: 'line',
        x: sx,
        y: sy,
        width: ex - sx,
        height: ey - sy,
        points: [
          { x: 0, y: 0 },
          { x: ex - sx, y: ey - sy },
        ],
        strokeColor: el.strokeColor,
        backgroundColor: 'transparent',
        strokeWidth: el.strokeWidth,
        strokeStyle: el.strokeStyle,
        roughness: el.roughness,
      }),
    };
  }

  // Open single-stroke double-headed arrow (brief hook/reversal near BOTH start and end)
  if (worldPts.length >= 10 && pathLen > diag * 1.12 && startEndDist > diag * 0.45) {
    const segLen = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
    let startIdx = 1;
    while (startIdx < Math.floor(worldPts.length * 0.3) && segLen(worldPts[0], worldPts[startIdx]) < diag * 0.08) {
      startIdx++;
    }
    let endIdx = worldPts.length - 2;
    while (endIdx > Math.ceil(worldPts.length * 0.7) && segLen(worldPts[worldPts.length - 1], worldPts[endIdx]) < diag * 0.08) {
      endIdx--;
    }
    const shaftVecX = worldPts[endIdx].x - worldPts[startIdx].x;
    const shaftVecY = worldPts[endIdx].y - worldPts[startIdx].y;
    const shaftLen = Math.hypot(shaftVecX, shaftVecY);
    if (shaftLen > diag * 0.45) {
      const startHook = worldPts.slice(0, startIdx + 1);
      const endHook = worldPts.slice(endIdx);
      const sTurnX = startHook[startHook.length - 1].x - startHook[0].x;
      const sTurnY = startHook[startHook.length - 1].y - startHook[0].y;
      const eTurnX = endHook[endHook.length - 1].x - endHook[0].x;
      const eTurnY = endHook[endHook.length - 1].y - endHook[0].y;
      const sDot = (sTurnX * shaftVecX + sTurnY * shaftVecY) / (Math.max(1, Math.hypot(sTurnX, sTurnY)) * shaftLen);
      const eDot = (eTurnX * shaftVecX + eTurnY * shaftVecY) / (Math.max(1, Math.hypot(eTurnX, eTurnY)) * shaftLen);
      if (sDot < -0.2 && eDot < -0.2) {
        const sx = Math.round(worldPts[startIdx].x);
        const sy = Math.round(worldPts[startIdx].y);
        const ex = Math.round(worldPts[endIdx].x);
        const ey = Math.round(worldPts[endIdx].y);
        return {
          kind: 'double-arrow',
          label: 'Double Arrow',
          confidence: 0.84,
          element: createExcalidrawElement({
            type: 'arrow',
            x: sx,
            y: sy,
            width: ex - sx,
            height: ey - sy,
            points: [
              { x: 0, y: 0 },
              { x: ex - sx, y: ey - sy },
            ],
            startArrowhead: 'arrow',
            endArrowhead: 'arrow',
            strokeColor: el.strokeColor,
            backgroundColor: 'transparent',
            strokeWidth: el.strokeWidth,
            strokeStyle: el.strokeStyle,
            roughness: el.roughness,
          }),
        };
      }
    }
  }

  // Defer base circle / rectangle / diamond / triangle / hook-arrow classification
  const base = recognizeHandDrawnShape(el);

  // Closed loop radial-peak & polygon-corner detection for Star / Cloud / Hexagon / Pill refinement
  if (startEndDist <= diag * 0.42 && w >= 36 && h >= 36) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = Math.max(1, w / 2);
    const ry = Math.max(1, h / 2);
    const radii = worldPts.map((p) => Math.hypot((p.x - cx) / rx, (p.y - cy) / ry));

    // Count significant local peaks & valleys using an adaptive window proportional to stroke density
    const win = Math.max(2, Math.min(8, Math.floor(radii.length / 18)));
    let peaks = 0;
    let valleys = 0;
    let avgValleyDepth = 0;
    let valleyCount = 0;
    for (let i = 0; i < radii.length; i++) {
      const r = radii[i];
      const rPrev = radii[(i - 1 + radii.length) % radii.length];
      const rNext = radii[(i + 1) % radii.length];
      const rLeft = radii[(i - win + radii.length) % radii.length];
      const rRight = radii[(i + win) % radii.length];
      if (r >= rPrev && r > rNext && r > 0.94) {
        const rise = r - Math.min(rLeft, rRight);
        if (rise > 0.08) peaks++;
      }
      if (r <= rPrev && r < rNext && r < 0.96) {
        const depth = Math.max(rLeft, rRight) - r;
        if (depth > 0.08) {
          valleys++;
          avgValleyDepth += depth;
          valleyCount++;
        }
      }
    }
    const meanValleyDepth = valleyCount > 0 ? avgValleyDepth / valleyCount : 0;

    // Deep sharp valleys => Star; gentler rounded lobes => Cloud (both override smooth ellipse fallback)
    if (peaks >= 5 && valleys >= 4 && meanValleyDepth >= 0.28 && (!base || base.kind === 'ellipse' || base.confidence < 0.85)) {
      return {
        kind: 'star',
        label: 'Star',
        confidence: 0.86,
        element: createExcalidrawElement({
          type: 'rectangle',
          shapeVariant: 'star',
          x: Math.round(minX),
          y: Math.round(minY),
          width: Math.round(w),
          height: Math.round(h),
          strokeColor: el.strokeColor,
          backgroundColor: 'transparent',
          fillStyle: 'solid',
          strokeWidth: el.strokeWidth,
          roughness: el.roughness,
        }),
      };
    }

    // Detect 6-vertex hexagon using simplified closed polygon corners + straight-side check
    // before scalloped cloud check (since hexagon edge midpoints create mild radial minima).
    const closedPoly = simplifyPolylineRDP(worldPts, Math.max(4, diag * 0.045), {
      preserveCorners: true,
      cornerCosThreshold: 0.55,
    });
    const vertices = closedPoly.length >= 2 &&
      Math.hypot(closedPoly[0].x - closedPoly[closedPoly.length - 1].x, closedPoly[0].y - closedPoly[closedPoly.length - 1].y) < diag * 0.22
      ? closedPoly.slice(0, -1)
      : closedPoly;
    if (vertices.length === 6 && (!base || base.kind === 'ellipse' || base.confidence < 0.84)) {
      // Confirm flat edges: a hexagon's sides lie close to straight chords between vertices,
      // unlike a rounded cloud whose lobes bulge outward.
      let maxSideRatio = 0;
      for (const p of worldPts) {
        let minEdgeDist = Infinity;
        for (let k = 0; k < vertices.length; k++) {
          const a = vertices[k];
          const b = vertices[(k + 1) % vertices.length];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const lenSq = dx * dx + dy * dy;
          const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq)) : 0;
          const d = Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
          if (d < minEdgeDist) minEdgeDist = d;
        }
        const ratio = minEdgeDist / Math.max(1, diag);
        if (ratio > maxSideRatio) maxSideRatio = ratio;
      }
      if (maxSideRatio < 0.04) {
        return {
          kind: 'hexagon',
          label: 'Hexagon',
          confidence: 0.84,
          element: createExcalidrawElement({
            type: 'rectangle',
            shapeVariant: 'hexagon',
            x: Math.round(minX),
            y: Math.round(minY),
            width: Math.round(w),
            height: Math.round(h),
            strokeColor: el.strokeColor,
            backgroundColor: 'transparent',
            fillStyle: 'solid',
            strokeWidth: el.strokeWidth,
            roughness: el.roughness,
          }),
        };
      }
    }

    if (peaks >= 4 && valleys >= 3 && meanValleyDepth >= 0.08 && meanValleyDepth < 0.34 && (!base || base.kind === 'ellipse' || base.confidence < 0.85)) {
      return {
        kind: 'cloud',
        label: 'Cloud',
        confidence: 0.82,
        element: createExcalidrawElement({
          type: 'rectangle',
          shapeVariant: 'cloud',
          x: Math.round(minX),
          y: Math.round(minY),
          width: Math.round(w),
          height: Math.round(h),
          strokeColor: el.strokeColor,
          backgroundColor: 'transparent',
          fillStyle: 'solid',
          strokeWidth: el.strokeWidth,
          roughness: el.roughness,
        }),
      };
    }

    // Elongated horizontal pill/capsule vs sharp rectangle
    if (base?.kind === 'rectangle' && w > h * 2.15) {
      const cornerPts = worldPts.filter((p) => {
        const nearLeftRight = p.x < minX + w * 0.12 || p.x > maxX - w * 0.12;
        const nearTopBot = p.y < minY + h * 0.18 || p.y > maxY - h * 0.18;
        return nearLeftRight && nearTopBot;
      });
      if (cornerPts.length <= Math.max(1, Math.floor(worldPts.length * 0.08))) {
        return {
          kind: 'pill',
          label: 'Pill',
          confidence: 0.85,
          element: createExcalidrawElement({
            type: 'rectangle',
            shapeVariant: 'sla-pill',
            x: Math.round(minX),
            y: Math.round(minY),
            width: Math.round(w),
            height: Math.round(h),
            roundness: true,
            borderRadius: Math.round(h / 2),
            strokeColor: el.strokeColor,
            backgroundColor: 'transparent',
            fillStyle: 'solid',
            strokeWidth: el.strokeWidth,
            roughness: el.roughness,
          }),
        };
      }
    }
  }

  if (base) return base;
  return null;
}

/**
 * Recognizes multi-stroke shapes built from 3 or 4 separate straight-ish ink strokes
 * (e.g. a hand-drawn box made of 4 separate edges, or a triangle made of 3 edges).
 */
export function recognizeMultiStrokeShape(
  strokes: ExcalidrawElement[]
): { kind: 'rectangle' | 'triangle'; label: string; confidence: number; element: ExcalidrawElement } | null {
  const valid = strokes.filter(
    (s) => !s.isDeleted && s.type === 'freedraw' && !s.isHighlighter && s.points && s.points.length >= 2
  );
  if (valid.length < 3 || valid.length > 4) return null;

  const endpoints: Array<{ start: Point; end: Point; len: number }> = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of valid) {
    const pts = s.points!;
    const start = { x: s.x + pts[0].x, y: s.y + pts[0].y };
    const end = { x: s.x + pts[pts.length - 1].x, y: s.y + pts[pts.length - 1].y };
    let pathLen = 0;
    for (let i = 1; i < pts.length; i++) {
      pathLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    const direct = Math.hypot(end.x - start.x, end.y - start.y);
    if (direct < 18 || pathLen / Math.max(1, direct) > 1.28) return null;
    endpoints.push({ start, end, len: direct });
    minX = Math.min(minX, start.x, end.x);
    minY = Math.min(minY, start.y, end.y);
    maxX = Math.max(maxX, start.x, end.x);
    maxY = Math.max(maxY, start.y, end.y);
  }

  const w = maxX - minX;
  const h = maxY - minY;
  const diag = Math.hypot(w, h);
  if (diag < 36 || w < 24 || h < 24) return null;

  // Verify every endpoint clusters cleanly near at least one other stroke's endpoint
  const tol = Math.max(18, diag * 0.16);
  const allPts = endpoints.flatMap((e, idx) => [
    { pt: e.start, idx },
    { pt: e.end, idx },
  ]);
  for (const entry of allPts) {
    const hasMate = allPts.some(
      (other) => other.idx !== entry.idx && Math.hypot(other.pt.x - entry.pt.x, other.pt.y - entry.pt.y) <= tol
    );
    if (!hasMate) return null;
  }

  const ref = valid[0];
  if (valid.length === 4) {
    // Check that 2 segments are mostly horizontal and 2 are mostly vertical
    let horiz = 0;
    let vert = 0;
    for (const seg of endpoints) {
      const dx = Math.abs(seg.end.x - seg.start.x);
      const dy = Math.abs(seg.end.y - seg.start.y);
      if (dy <= dx * 0.35) horiz++;
      else if (dx <= dy * 0.35) vert++;
    }
    if (horiz === 2 && vert === 2) {
      return {
        kind: 'rectangle',
        label: 'Rectangle',
        confidence: 0.88,
        element: createExcalidrawElement({
          type: 'rectangle',
          x: Math.round(minX),
          y: Math.round(minY),
          width: Math.round(w),
          height: Math.round(h),
          strokeColor: ref.strokeColor,
          backgroundColor: 'transparent',
          strokeWidth: ref.strokeWidth,
          strokeStyle: ref.strokeStyle,
          roughness: ref.roughness,
        }),
      };
    }
  }

  if (valid.length === 3) {
    return {
      kind: 'triangle',
      label: 'Triangle',
      confidence: 0.83,
      element: createExcalidrawElement({
        type: 'rectangle',
        shapeVariant: 'triangle',
        x: Math.round(minX),
        y: Math.round(minY),
        width: Math.round(w),
        height: Math.round(h),
        strokeColor: ref.strokeColor,
        backgroundColor: 'transparent',
        strokeWidth: ref.strokeWidth,
        strokeStyle: ref.strokeStyle,
        roughness: ref.roughness,
      }),
    };
  }

  return null;
}

/**
 * Batch-beautifies selected elements (or all eligible ink strokes when passed selected slice):
 * - Converts rough freehand strokes into crisp diagram primitives where confidence >= 0.8
 * - Stabilizes remaining rough ink strokes so handwriting also looks crisp
 * - Straightens nearly horizontal/vertical standalone lines/arrows
 */
export function beautifySketchSelection(
  allElements: ExcalidrawElement[],
  targetIds?: string[]
): { elements: ExcalidrawElement[]; convertedCount: number; smoothedCount: number } {
  const idSet = targetIds && targetIds.length > 0 ? new Set(targetIds) : null;
  let convertedCount = 0;
  let smoothedCount = 0;

  const next = allElements.map((el) => {
    if (el.isDeleted || el.locked) return el;
    if (idSet && !idSet.has(el.id)) return el;

    if (el.type === 'freedraw' && !el.isHighlighter && el.points && el.points.length >= 4) {
      const match = recognizeHandDrawnShapeEnhanced(el);
      if (match && match.confidence >= 0.8) {
        convertedCount++;
        return {
          ...match.element,
          id: el.id,
          groupIds: el.groupIds,
          opacity: el.opacity,
          version: el.version + 1,
        };
      }
      const stabilized = stabilizeStrokePoints(el.points, el.pointPressures, 75);
      smoothedCount++;
      return {
        ...el,
        points: stabilized.points,
        pointPressures: stabilized.pressures,
        version: el.version + 1,
      };
    }

    if ((el.type === 'line' || el.type === 'arrow') && el.points && el.points.length === 2) {
      const p0 = el.points[0];
      const p1 = el.points[1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      if (Math.abs(dy) > 0 && Math.abs(dy) < Math.abs(dx) * 0.1 && Math.abs(dx) > 24) {
        smoothedCount++;
        return {
          ...el,
          height: 0,
          points: [p0, { x: p1.x, y: p0.y }],
          version: el.version + 1,
        };
      }
      if (Math.abs(dx) > 0 && Math.abs(dx) < Math.abs(dy) * 0.1 && Math.abs(dy) > 24) {
        smoothedCount++;
        return {
          ...el,
          width: 0,
          points: [p0, { x: p0.x, y: p1.y }],
          version: el.version + 1,
        };
      }
    }

    return el;
  });

  return { elements: next, convertedCount, smoothedCount };
}

// ---------------------------------------------------------------------------
// 4. Onion-Skin Trace Paper & Contour Vectorizer (Image -> Ink Strokes)
// ---------------------------------------------------------------------------

export function createTraceUnderlayElement(opts: {
  imageDataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  viewportCenter: Point;
  opacityPct?: number;
  maxSpan?: number;
}): ExcalidrawElement {
  const maxSpan = opts.maxSpan ?? 720;
  const nw = Math.max(80, opts.naturalWidth || 640);
  const nh = Math.max(80, opts.naturalHeight || 480);
  const scale = Math.min(1, maxSpan / Math.max(nw, nh));
  const width = Math.round(nw * scale);
  const height = Math.round(nh * scale);
  return createExcalidrawElement({
    type: 'image',
    name: 'Trace Underlay',
    imageDataUrl: opts.imageDataUrl,
    naturalWidth: nw,
    naturalHeight: nh,
    x: Math.round(opts.viewportCenter.x - width / 2),
    y: Math.round(opts.viewportCenter.y - height / 2),
    width,
    height,
    opacity: Math.max(15, Math.min(100, opts.opacityPct ?? 35)),
    locked: true,
    imageMask: 'rounded',
    strokeColor: '#64748b',
    backgroundColor: 'transparent',
  });
}

/**
 * Pure deterministic edge/contour vectorizer:
 * Given a grayscale luminance buffer (`width * height`, 0..255), thresholds dark lines or Sobel edges
 * and extracts simplified `freedraw` vector polylines in canvas space.
 */
export function traceMonochromeContourPaths(
  lumaBuffer: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options: {
    threshold?: number; // 0..255 (pixels <= threshold become ink in dark-line mode)
    edgeMode?: 'dark-ink' | 'sobel-edge';
    traceStyle?: 'centerline' | 'outline';
    contrastBoost?: number; // 0..100
    minChainLength?: number;
    simplifyEpsilon?: number;
    targetOrigin?: Point;
    targetScale?: number;
    strokeColor?: string;
    strokeWidth?: number;
    maxStrokes?: number;
  } = {}
): ExcalidrawElement[] {
  if (width < 4 || height < 4 || lumaBuffer.length < width * height) return [];

  const threshold = options.threshold ?? 138;
  const edgeMode = options.edgeMode ?? 'dark-ink';
  const traceStyle = options.traceStyle ?? 'centerline';
  const contrastBoost = Math.max(0, Math.min(100, options.contrastBoost ?? 0));
  const minChain = Math.max(3, options.minChainLength ?? 5);
  const epsilon = options.simplifyEpsilon ?? 1.25;
  const scale = options.targetScale ?? 1;
  const origin = options.targetOrigin ?? { x: 0, y: 0 };
  const strokeColor = sanitizeSvgColor(options.strokeColor, '#111827');
  const strokeWidth = options.strokeWidth ?? 2;
  const maxStrokes = Math.max(10, Math.min(500, options.maxStrokes ?? 240));

  // Adaptive document contrast stretch: anchors the bright paper level near white so faint strokes darken cleanly
  let workingLuma: Uint8Array | Uint8ClampedArray = lumaBuffer;
  if (contrastBoost > 0) {
    let minV = 255;
    let maxV = 0;
    const total = width * height;
    for (let i = 0; i < total; i++) {
      const val = lumaBuffer[i];
      if (val < minV) minV = val;
      if (val > maxV) maxV = val;
    }
    const range = Math.max(1, maxV - minV);
    const blend = Math.min(1, contrastBoost / 100);
    const gamma = 1 + blend * 1.4; // gently lifts paper and darkens faint pencil/marker ink
    const boosted = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      const norm = (lumaBuffer[i] - minV) / range;
      const stretched = Math.pow(norm, gamma) * 255;
      const mixed = lumaBuffer[i] * (1 - blend) + stretched * blend;
      boosted[i] = mixed < 0 ? 0 : mixed > 255 ? 255 : Math.round(mixed);
    }
    workingLuma = boosted;
  }

  // Build binary foreground mask (1 = edge/ink pixel, 0 = paper)
  const mask = new Uint8Array(width * height);
  if (edgeMode === 'sobel-edge') {
    const edgeThresh = Math.max(24, 255 - threshold);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const tl = workingLuma[(y - 1) * width + (x - 1)];
        const tc = workingLuma[(y - 1) * width + x];
        const tr = workingLuma[(y - 1) * width + (x + 1)];
        const ml = workingLuma[y * width + (x - 1)];
        const mr = workingLuma[y * width + (x + 1)];
        const bl = workingLuma[(y + 1) * width + (x - 1)];
        const bc = workingLuma[(y + 1) * width + x];
        const br = workingLuma[(y + 1) * width + (x + 1)];
        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const mag = Math.abs(gx) + Math.abs(gy);
        if (mag >= edgeThresh * 1.4) {
          mask[y * width + x] = 1;
        }
      }
    }
  } else {
    for (let i = 0; i < width * height; i++) {
      if (workingLuma[i] <= threshold) mask[i] = 1;
    }
  }

  // Centerline uses Zhang-Suen morphological thinning; Outline extracts 1px boundary pixels
  const thinMask = new Uint8Array(width * height);
  if (traceStyle === 'outline') {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        if (mask[idx] === 0) continue;
        if (
          mask[idx - 1] === 0 ||
          mask[idx + 1] === 0 ||
          mask[idx - width] === 0 ||
          mask[idx + width] === 0
        ) {
          thinMask[idx] = 1;
        }
      }
    }
  } else {
    thinMask.set(mask);
    const toRemove: number[] = [];
    for (let pass = 0; pass < 14; pass++) {
      let changed = false;
      for (let sub = 0; sub < 2; sub++) {
        toRemove.length = 0;
        for (let y = 1; y < height - 1; y++) {
          for (let x = 1; x < width - 1; x++) {
            const idx = y * width + x;
            if (thinMask[idx] === 0) continue;
            const p2 = thinMask[(y - 1) * width + x];
            const p3 = thinMask[(y - 1) * width + (x + 1)];
            const p4 = thinMask[y * width + (x + 1)];
            const p5 = thinMask[(y + 1) * width + (x + 1)];
            const p6 = thinMask[(y + 1) * width + x];
            const p7 = thinMask[(y + 1) * width + (x - 1)];
            const p8 = thinMask[y * width + (x - 1)];
            const p9 = thinMask[(y - 1) * width + (x - 1)];
            const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
            if (b < 2 || b > 6) continue;
            const a =
              (p2 === 0 && p3 === 1 ? 1 : 0) +
              (p3 === 0 && p4 === 1 ? 1 : 0) +
              (p4 === 0 && p5 === 1 ? 1 : 0) +
              (p5 === 0 && p6 === 1 ? 1 : 0) +
              (p6 === 0 && p7 === 1 ? 1 : 0) +
              (p7 === 0 && p8 === 1 ? 1 : 0) +
              (p8 === 0 && p9 === 1 ? 1 : 0) +
              (p9 === 0 && p2 === 1 ? 1 : 0);
            if (a !== 1) continue;
            const c1 = sub === 0 ? p2 * p4 * p6 : p2 * p4 * p8;
            const c2 = sub === 0 ? p4 * p6 * p8 : p2 * p6 * p8;
            if (c1 === 0 && c2 === 0) {
              toRemove.push(idx);
            }
          }
        }
        if (toRemove.length > 0) {
          changed = true;
          for (let k = 0; k < toRemove.length; k++) {
            thinMask[toRemove[k]] = 0;
          }
        }
      }
      if (!changed) break;
    }
  }

  // Count 8-neighbors to start chains cleanly from endpoints/junctions before closed loops
  const neighborCount = (px: number, py: number): number => {
    let cnt = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = px + dx;
        const ny = py + dy;
        if (nx >= 0 && ny >= 0 && nx < width && ny < height && thinMask[ny * width + nx] === 1) {
          cnt++;
        }
      }
    }
    return cnt;
  };

  const visited = new Uint8Array(width * height);
  // Ordered clockwise 8-neighbors
  const dirs: ReadonlyArray<readonly [number, number]> = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];

  const walkFrom = (sx: number, sy: number): Point[] => {
    const startIdx = sy * width + sx;
    const chain: Point[] = [{ x: sx, y: sy }];
    visited[startIdx] = 1;
    let cx = sx;
    let cy = sy;
    let prevDir = 0;

    while (chain.length < 2400) {
      let bestDir = -1;
      let bestScore = -1e9;
      for (let dIdx = 0; dIdx < 8; dIdx++) {
        const [dx, dy] = dirs[dIdx];
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const nIdx = ny * width + nx;
        if (thinMask[nIdx] === 1 && visited[nIdx] === 0) {
          // Prefer continuing straight (lowest angle difference) and prefer 4-connected over diagonal when aligned
          const diff = Math.min((dIdx - prevDir + 8) % 8, (prevDir - dIdx + 8) % 8);
          const orthoBonus = dx === 0 || dy === 0 ? 0.35 : 0;
          const score = -diff + orthoBonus;
          if (score > bestScore) {
            bestScore = score;
            bestDir = dIdx;
          }
        }
      }
      if (bestDir === -1) break;
      const [dx, dy] = dirs[bestDir];
      cx += dx;
      cy += dy;
      visited[cy * width + cx] = 1;
      prevDir = bestDir;
      chain.push({ x: cx, y: cy });
    }

    // Close loop cleanly if tail ends adjacent to start
    if (chain.length >= 6 && Math.max(Math.abs(cx - sx), Math.abs(cy - sy)) <= 1) {
      chain.push({ x: sx, y: sy });
    }
    return chain;
  };

  const rawChains: Point[][] = [];

  // Pass 1: Trace open strokes and branches starting from degree-1 endpoints or degree >= 3 junctions
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (thinMask[idx] === 0 || visited[idx] === 1) continue;
      const deg = neighborCount(x, y);
      if (deg === 1 || deg >= 3) {
        const chain = walkFrom(x, y);
        if (chain.length >= minChain) rawChains.push(chain);
      }
    }
  }

  // Pass 2: Trace remaining closed loops
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (thinMask[idx] === 0 || visited[idx] === 1) continue;
      const chain = walkFrom(x, y);
      if (chain.length >= minChain) rawChains.push(chain);
    }
  }

  // Sort longest contours first and cap at maxStrokes
  rawChains.sort((a, b) => b.length - a.length);
  const selected = rawChains.slice(0, maxStrokes);

  const idBatch = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const elements: ExcalidrawElement[] = [];
  for (let i = 0; i < selected.length; i++) {
    const scaled = selected[i].map((p) => ({
      x: origin.x + p.x * scale,
      y: origin.y + p.y * scale,
    }));
    const simplified = simplifyPolylineRDP(scaled, epsilon, {
      preserveCorners: true,
      cornerCosThreshold: 0.25,
    });
    if (simplified.length < 2) continue;

    const xs = simplified.map((p) => p.x);
    const ys = simplified.map((p) => p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);

    elements.push(
      createExcalidrawElement({
        id: `trace_vec_${idBatch}_${i}`,
        type: 'freedraw',
        brushStyle: 'fineliner',
        x: Math.round(minX),
        y: Math.round(minY),
        width: Math.max(4, Math.round(maxX - minX)),
        height: Math.max(4, Math.round(maxY - minY)),
        points: simplified.map((p) => ({
          x: Number((p.x - minX).toFixed(2)),
          y: Number((p.y - minY).toFixed(2)),
        })),
        strokeColor,
        backgroundColor: 'transparent',
        strokeWidth,
        roughness: 0,
      })
    );
  }

  return elements;
}

const MARKER_PALETTE: ReadonlyArray<{ hex: string; r: number; g: number; b: number }> = [
  { hex: '#1e293b', r: 30, g: 41, b: 59 },    // dark slate / black marker
  { hex: '#2563eb', r: 37, g: 99, b: 235 },   // blue marker
  { hex: '#dc2626', r: 220, g: 38, b: 38 },   // red marker
  { hex: '#16a34a', r: 22, g: 163, b: 74 },   // green marker
  { hex: '#ea580c', r: 234, g: 88, b: 12 },   // orange marker
  { hex: '#7c3aed', r: 124, g: 58, b: 237 },  // purple marker
];

/**
 * Separates a whiteboard photo's RGBA buffer into quantized marker color channels
 * (black, blue, red, green, orange, purple) and traces each channel into colored ink strokes.
 */
export function traceMultiColorMarkerPaths(
  rgbaBuffer: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options: {
    threshold?: number; // 0..255 (paper cutoff)
    traceStyle?: 'centerline' | 'outline';
    contrastBoost?: number;
    minChainLength?: number;
    simplifyEpsilon?: number;
    targetOrigin?: Point;
    targetScale?: number;
    strokeWidth?: number;
    maxStrokes?: number;
  } = {}
): ExcalidrawElement[] {
  if (width < 4 || height < 4 || rgbaBuffer.length < width * height * 4) return [];

  const total = width * height;
  const threshold = options.threshold ?? 165;
  const maxStrokes = Math.max(20, Math.min(500, options.maxStrokes ?? 240));
  const perColorCap = Math.max(12, Math.floor(maxStrokes / 2));

  const channels = MARKER_PALETTE.map(() => new Uint8Array(total).fill(255));
  const channelCounts = new Array<number>(MARKER_PALETTE.length).fill(0);

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    const a = rgbaBuffer[idx + 3] / 255;
    const r = rgbaBuffer[idx] * a + 255 * (1 - a);
    const g = rgbaBuffer[idx + 1] * a + 255 * (1 - a);
    const b = rgbaBuffer[idx + 2] * a + 255 * (1 - a);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);

    // Keep pixels that are either darker than threshold OR clearly chromatic marker ink
    if (luma > threshold && sat < 48) continue;

    let bestBucket = 0;
    if (sat < 36) {
      bestBucket = 0; // neutral dark ink
    } else {
      let bestDist = Infinity;
      for (let c = 1; c < MARKER_PALETTE.length; c++) {
        const ref = MARKER_PALETTE[c];
        const dr = r - ref.r;
        const dg = g - ref.g;
        const db = b - ref.b;
        const dist = dr * dr + dg * dg + db * db;
        if (dist < bestDist) {
          bestDist = dist;
          bestBucket = c;
        }
      }
    }
    channels[bestBucket][i] = 20;
    channelCounts[bestBucket]++;
  }

  const allStrokes: ExcalidrawElement[] = [];
  for (let c = 0; c < MARKER_PALETTE.length; c++) {
    if (channelCounts[c] < 10) continue;
    if (allStrokes.length >= maxStrokes) break;
    const remaining = maxStrokes - allStrokes.length;
    const strokes = traceMonochromeContourPaths(channels[c], width, height, {
      threshold: 120,
      edgeMode: 'dark-ink',
      traceStyle: options.traceStyle ?? 'centerline',
      contrastBoost: options.contrastBoost,
      minChainLength: options.minChainLength ?? 4,
      simplifyEpsilon: options.simplifyEpsilon ?? 1.25,
      targetOrigin: options.targetOrigin,
      targetScale: options.targetScale,
      strokeColor: MARKER_PALETTE[c].hex,
      strokeWidth: options.strokeWidth ?? 2,
      maxStrokes: Math.min(perColorCap, remaining),
    });
    allStrokes.push(...strokes);
  }

  return allStrokes.slice(0, maxStrokes);
}
