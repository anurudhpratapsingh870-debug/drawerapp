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
} from './traceInkGeometry';

export {
  simplifyPolylineRDP,
  stabilizeStrokePoints,
  computeChiselInkOutline,
  freedrawToSvgFragment,
  freedrawToPptxShapeXml,
};

export type EnhancedShapeKind =
  | RecognizedShapeResult['kind']
  | 'line'
  | 'pill'
  | 'star'
  | 'cloud'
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

  // Open near-straight stroke -> check if straight line or directional stroke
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

  // Defer base circle / rectangle / diamond / triangle / hook-arrow classification
  const base = recognizeHandDrawnShape(el);

  // Closed loop radial-peak detection for Star / Cloud / Pill refinement
  if (startEndDist <= diag * 0.42 && w >= 36 && h >= 36) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = Math.max(1, w / 2);
    const ry = Math.max(1, h / 2);
    const radii = worldPts.map((p) => Math.hypot((p.x - cx) / rx, (p.y - cy) / ry));

    // Count significant local peaks in normalized radius
    let peaks = 0;
    let valleys = 0;
    for (let i = 2; i < radii.length - 2; i++) {
      const r = radii[i];
      if (r > radii[i - 1] && r >= radii[i + 1] && r > 0.92) {
        if (r - Math.min(radii[i - 2], radii[i + 2]) > 0.16) peaks++;
      }
      if (r < radii[i - 1] && r <= radii[i + 1] && r < 0.72) {
        if (Math.max(radii[i - 2], radii[i + 2]) - r > 0.18) valleys++;
      }
    }

    if (peaks >= 5 && valleys >= 4 && (!base || base.confidence < 0.85)) {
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
  const minChain = Math.max(3, options.minChainLength ?? 5);
  const epsilon = options.simplifyEpsilon ?? 1.25;
  const scale = options.targetScale ?? 1;
  const origin = options.targetOrigin ?? { x: 0, y: 0 };
  const strokeColor = options.strokeColor ?? '#111827';
  const strokeWidth = options.strokeWidth ?? 2;
  const maxStrokes = options.maxStrokes ?? 140;

  // Build binary foreground mask (1 = edge/ink pixel, 0 = paper)
  const mask = new Uint8Array(width * height);
  if (edgeMode === 'sobel-edge') {
    const edgeThresh = Math.max(24, 255 - threshold);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const tl = lumaBuffer[(y - 1) * width + (x - 1)];
        const tc = lumaBuffer[(y - 1) * width + x];
        const tr = lumaBuffer[(y - 1) * width + (x + 1)];
        const ml = lumaBuffer[y * width + (x - 1)];
        const mr = lumaBuffer[y * width + (x + 1)];
        const bl = lumaBuffer[(y + 1) * width + (x - 1)];
        const bc = lumaBuffer[(y + 1) * width + x];
        const br = lumaBuffer[(y + 1) * width + (x + 1)];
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
      if (lumaBuffer[i] <= threshold) mask[i] = 1;
    }
  }

  // Zhang-Suen iterative 1-pixel morphological thinning so thick lines become clean centerlines
  const thinMask = new Uint8Array(mask);
  const toRemove: number[] = [];
  for (let pass = 0; pass < 10; pass++) {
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

  const elements: ExcalidrawElement[] = [];
  for (let i = 0; i < selected.length; i++) {
    const scaled = selected[i].map((p) => ({
      x: origin.x + p.x * scale,
      y: origin.y + p.y * scale,
    }));
    const simplified = simplifyPolylineRDP(scaled, epsilon);
    if (simplified.length < 2) continue;

    const xs = simplified.map((p) => p.x);
    const ys = simplified.map((p) => p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);

    elements.push(
      createExcalidrawElement({
        id: `trace_vec_${Date.now()}_${i}`,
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
