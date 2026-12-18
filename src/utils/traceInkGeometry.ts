/**
 * Pure zero-cycle geometry & vector ink serialization helpers for Calque Trace.
 * Shared by canvas renderer, traceEngine, SVG exporter, and OOXML PPTX exporter.
 */
import type { ExcalidrawElement, Point, SketchBrushStyle } from '../types/excalidraw.ts';
import { getNormalizedBounds } from './excalidrawGeometry.ts';

function perpendicularDistance(pt: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(pt.x - a.x, pt.y - a.y);
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
  const px = a.x + t * dx;
  const py = a.y + t * dy;
  return Math.hypot(pt.x - px, pt.y - py);
}

/**
 * Returns true when vertex `i` forms a sharp corner/cusp that RDP should keep intact
 * (e.g. handwritten 'M', 'W', '4', 'V', sharp arrow tips).
 */
function isSharpCorner(points: Point[], i: number, cosThreshold = 0.25): boolean {
  if (i <= 0 || i >= points.length - 1) return false;
  const a = points[i - 1];
  const b = points[i];
  const c = points[i + 1];
  const v1x = b.x - a.x;
  const v1y = b.y - a.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const len1 = Math.hypot(v1x, v1y);
  const len2 = Math.hypot(v2x, v2y);
  if (len1 < 2.2 || len2 < 2.2) return false;
  const cos = (v1x * v2x + v1y * v2y) / (len1 * len2);
  return cos <= cosThreshold;
}

function simplifyPolylineWithIndices(
  points: Point[],
  epsilon: number,
  preserveCorners: boolean,
  cosThreshold = 0.25
): number[] {
  if (points.length <= 2 || epsilon <= 0) {
    return points.map((_, i) => i);
  }
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  if (preserveCorners) {
    for (let i = 1; i < points.length - 1; i++) {
      if (isSharpCorner(points, i, cosThreshold)) {
        keep[i] = 1;
      }
    }
  }

  const rdpRange = (start: number, end: number) => {
    if (end - start <= 1) return;
    let maxDist = 0;
    let splitIdx = -1;
    const first = points[start];
    const last = points[end];
    for (let i = start + 1; i < end; i++) {
      const d = perpendicularDistance(points[i], first, last);
      if (d > maxDist) {
        maxDist = d;
        splitIdx = i;
      }
    }
    if (splitIdx !== -1 && maxDist > epsilon) {
      keep[splitIdx] = 1;
      rdpRange(start, splitIdx);
      rdpRange(splitIdx, end);
    }
  };

  // Run RDP independently between locked sharp corners so cusps never get rounded off
  let segStart = 0;
  for (let i = 1; i < points.length; i++) {
    if (keep[i] === 1) {
      rdpRange(segStart, i);
      segStart = i;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < points.length; i++) {
    if (keep[i] === 1) indices.push(i);
  }
  return indices;
}

/**
 * Ramer-Douglas-Peucker polyline simplification keeping corners crisp while removing jitter.
 */
export function simplifyPolylineRDP(
  points: Point[],
  epsilon = 1.4,
  options?: { preserveCorners?: boolean; cornerCosThreshold?: number }
): Point[] {
  if (points.length <= 2 || epsilon <= 0) return points.map((p) => ({ x: p.x, y: p.y }));
  const indices = simplifyPolylineWithIndices(
    points,
    epsilon,
    options?.preserveCorners ?? false,
    options?.cornerCosThreshold ?? 0.25
  );
  return indices.map((i) => ({ x: points[i].x, y: points[i].y }));
}

/**
 * Stabilizes raw mouse/touch pointer coordinates into a smooth calligraphic path.
 * `smoothingPct` ranges from 0 (raw jitter) to 100 (heavy architectural ink stabilization).
 * Preserves sharp corners/cusps and simplifies pressure arrays in lockstep.
 */
export function stabilizeStrokePoints(
  points: Point[],
  pressures: number[] | undefined,
  smoothingPct = 45
): { points: Point[]; pressures?: number[] } {
  if (points.length <= 2 || smoothingPct <= 0) {
    return {
      points: points.map((p) => ({ x: p.x, y: p.y })),
      pressures: pressures ? [...pressures] : undefined,
    };
  }

  const clamped = Math.max(0, Math.min(100, smoothingPct));
  const weight = 0.15 + (clamped / 100) * 0.45;
  const passes = clamped >= 70 ? 3 : clamped >= 35 ? 2 : 1;

  let working = points.map((p) => ({ x: p.x, y: p.y }));
  let workingP = pressures ? [...pressures] : undefined;

  // Detect sharp cusps before smoothing so corners in handwriting stay crisp
  const cuspFlags = new Uint8Array(working.length);
  for (let i = 1; i < working.length - 1; i++) {
    if (isSharpCorner(working, i, 0.2)) {
      cuspFlags[i] = 1;
    }
  }

  for (let pass = 0; pass < passes; pass++) {
    const nextPts: Point[] = [{ ...working[0] }];
    const nextP: number[] = workingP ? [workingP[0] ?? 0.55] : [];
    for (let i = 1; i < working.length - 1; i++) {
      const prev = working[i - 1];
      const curr = working[i];
      const next = working[i + 1];
      const localWeight = cuspFlags[i] === 1 ? weight * 0.18 : weight;
      const avgX = (prev.x + next.x) * 0.5;
      const avgY = (prev.y + next.y) * 0.5;
      nextPts.push({
        x: Number((curr.x * (1 - localWeight) + avgX * localWeight).toFixed(2)),
        y: Number((curr.y * (1 - localWeight) + avgY * localWeight).toFixed(2)),
      });
      if (workingP) {
        const pPrev = workingP[i - 1] ?? 0.55;
        const pCurr = workingP[i] ?? 0.55;
        const pNext = workingP[i + 1] ?? 0.55;
        nextP.push(
          Number((pCurr * (1 - localWeight) + ((pPrev + pNext) * 0.5) * localWeight).toFixed(3))
        );
      }
    }
    nextPts.push({ ...working[working.length - 1] });
    if (workingP) {
      nextP.push(workingP[workingP.length - 1] ?? 0.55);
      workingP = nextP;
    }
    working = nextPts;
  }

  if (working.length > 14) {
    const eps = 0.55 + (clamped / 100) * 0.75;
    const kept = simplifyPolylineWithIndices(working, eps, true, 0.2);
    working = kept.map((i) => ({ x: working[i].x, y: working[i].y }));
    if (workingP) {
      workingP = kept.map((i) => workingP![i] ?? 0.55);
    }
  }

  return { points: working, pressures: workingP };
}

export function computeChiselInkOutline(
  points: Point[],
  baseWidth = 3,
  pressures?: number[],
  brushStyle: SketchBrushStyle = 'calligraphy'
): Point[] {
  if (points.length < 2) return [];
  const { points: smoothPts, pressures: smoothPressures } = stabilizeStrokePoints(
    points,
    pressures,
    brushStyle === 'calligraphy' ? 50 : brushStyle === 'fineliner' ? 40 : 35
  );
  if (smoothPts.length < 2) return [];

  const leftEdge: Point[] = [];
  const rightEdge: Point[] = [];
  const nibAngleRad = Math.PI / 5;
  let prevNx: number | null = null;
  let prevNy: number | null = null;

  for (let i = 0; i < smoothPts.length; i++) {
    const prev = smoothPts[Math.max(0, i - 1)];
    const curr = smoothPts[i];
    const next = smoothPts[Math.min(smoothPts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy);

    // Handle coincident or zero-length hairpin reversals without undefined normals
    const tx: number = len > 0.01 ? dx / len : prevNy !== null ? prevNy : 1;
    const ty: number = len > 0.01 ? dy / len : prevNx !== null ? -prevNx : 0;
    let nx: number = -ty;
    let ny: number = tx;

    // Prevent bowtie self-intersection on tight loops or sharp direction reversals
    let tightTurnClamp = 1;
    if (prevNx !== null && prevNy !== null) {
      const dot = nx * prevNx + ny * prevNy;
      if (dot < -0.1) {
        // Clamp half-width inside hairpin turns and align normal smoothly rather than flipping 180°
        tightTurnClamp = Math.max(0.32, 0.72 + dot * 0.3);
        const blendX = prevNx * 0.55 + nx * 0.45;
        const blendY = prevNy * 0.55 + ny * 0.45;
        const bLen = Math.hypot(blendX, blendY);
        if (bLen > 0.05) {
          nx = blendX / bLen;
          ny = blendY / bLen;
        } else {
          nx = prevNx;
          ny = prevNy;
        }
      } else if (dot < 0.5) {
        tightTurnClamp = 0.78;
      }
    }
    prevNx = nx;
    prevNy = ny;

    const stepPrev =
      i > 0 ? Math.hypot(curr.x - smoothPts[i - 1].x, curr.y - smoothPts[i - 1].y) : 4;
    const stepNext =
      i < smoothPts.length - 1 ? Math.hypot(smoothPts[i + 1].x - curr.x, smoothPts[i + 1].y - curr.y) : stepPrev;
    const stepDist = stepPrev;

    const velocityFactor =
      brushStyle === 'fineliner'
        ? Math.max(0.55, Math.min(1.16, 1.08 - stepDist * 0.011))
        : Math.max(0.45, Math.min(1.22, 1.15 - stepDist * 0.015));
    const endTaper =
      brushStyle === 'marker'
        ? i === 0 || i === smoothPts.length - 1
          ? 0.72
          : i === 1 || i === smoothPts.length - 2
          ? 0.9
          : 1
        : brushStyle === 'fineliner'
        ? i === 0 || i === smoothPts.length - 1
          ? 0.42
          : i === 1 || i === smoothPts.length - 2
          ? 0.78
          : 1
        : i === 0 || i === smoothPts.length - 1
        ? 0.34
        : i === 1 || i === smoothPts.length - 2
        ? 0.72
        : 1;

    const p = smoothPressures?.[i] !== undefined ? smoothPressures[i] : velocityFactor;
    const chiselBias =
      brushStyle === 'calligraphy'
        ? 0.68 + 0.52 * Math.abs(Math.sin(Math.atan2(dy, dx) - nibAngleRad))
        : 1;
    const scale = brushStyle === 'marker' ? 1.48 : brushStyle === 'fineliner' ? 0.62 : 0.78;
    const rawHalfW = baseWidth * p * endTaper * chiselBias * scale * tightTurnClamp;
    // Cap half-width against tight segment spacing during sharp bends to prevent edge inversion
    const minLocalStep = Math.min(stepPrev, stepNext);
    const miterLimit = tightTurnClamp < 1 && minLocalStep > 0 ? Math.max(0.9, minLocalStep * 0.95) : rawHalfW;
    const halfW = Math.max(0.55, Math.min(rawHalfW, miterLimit));

    leftEdge.push({
      x: Number((curr.x + nx * halfW).toFixed(2)),
      y: Number((curr.y + ny * halfW).toFixed(2)),
    });
    rightEdge.push({
      x: Number((curr.x - nx * halfW).toFixed(2)),
      y: Number((curr.y - ny * halfW).toFixed(2)),
    });
  }

  return [...leftEdge, ...rightEdge.reverse()];
}

export function sanitizeSvgColor(color: string | undefined, fallback = '#111827'): string {
  const raw = (color || '').trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(raw)) return raw;
  if (/^rgba?\(\s*[\d.\s,%]+\)$/i.test(raw)) return raw;
  if (/^hsla?\(\s*[\d.\s,%deg]+\)$/i.test(raw)) return raw;
  if (/^[a-zA-Z]{3,20}$/.test(raw)) return raw;
  return fallback;
}

export function buildSmoothInkSvgPath(pts: Point[], offsetX = 0, offsetY = 0): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${(offsetX + pts[0].x).toFixed(2)} ${(offsetY + pts[0].y).toFixed(2)}`;
  const parts: string[] = [`M ${(offsetX + pts[0].x).toFixed(2)} ${(offsetY + pts[0].y).toFixed(2)}`];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const vx1 = curr.x - prev.x;
    const vy1 = curr.y - prev.y;
    const vx2 = next.x - curr.x;
    const vy2 = next.y - curr.y;
    const len1 = Math.hypot(vx1, vy1);
    const len2 = Math.hypot(vx2, vy2);
    const cos = len1 > 0.01 && len2 > 0.01 ? (vx1 * vx2 + vy1 * vy2) / (len1 * len2) : 1;
    if (cos < 0.35) {
      parts.push(`L ${(offsetX + curr.x).toFixed(2)} ${(offsetY + curr.y).toFixed(2)}`);
    } else {
      const mx = ((curr.x + next.x) / 2 + offsetX).toFixed(2);
      const my = ((curr.y + next.y) / 2 + offsetY).toFixed(2);
      parts.push(`Q ${(offsetX + curr.x).toFixed(2)} ${(offsetY + curr.y).toFixed(2)} ${mx} ${my}`);
    }
  }
  const last = pts[pts.length - 1];
  parts.push(`L ${(offsetX + last.x).toFixed(2)} ${(offsetY + last.y).toFixed(2)}`);
  return parts.join(' ');
}

function renderWashiSvgFragment(el: ExcalidrawElement, opacity: number): string {
  if (!el.points || el.points.length < 2) return '';
  const bandW = Math.max(18, el.strokeWidth * 6);
  const pathD = buildSmoothInkSvgPath(el.points, el.x, el.y);
  const pattern = el.washiPattern || 'diagonal';
  const safeColor = sanitizeSvgColor(el.strokeColor);
  const baseOpacity = (opacity * 0.56).toFixed(3);
  const overlayOpacity = (opacity * 0.45).toFixed(3);

  let overlay = '';
  if (pattern === 'grid') {
    overlay = `<path d="${pathD}" fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="${(bandW * 0.48).toFixed(1)}" stroke-dasharray="2 7" stroke-linecap="butt" opacity="${overlayOpacity}" />` +
      `<path d="${pathD}" fill="none" stroke="${safeColor}" stroke-width="1.2" stroke-dasharray="8 4" opacity="${(opacity * 0.5).toFixed(3)}" />`;
  } else if (pattern === 'botanical') {
    const dots: string[] = [];
    let acc = 0;
    for (let i = 1; i < el.points.length; i++) {
      const a = el.points[i - 1];
      const b = el.points[i];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      acc += seg;
      if (acc >= 16) {
        acc = 0;
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const cx = (el.x + b.x).toFixed(1);
        const cy = (el.y + b.y).toFixed(1);
        const deg = ((angle * 180) / Math.PI + (i % 2 === 0 ? 34 : -34)).toFixed(1);
        dots.push(
          `<ellipse cx="${cx}" cy="${cy}" rx="4.2" ry="1.9" transform="rotate(${deg} ${cx} ${cy})" fill="rgba(255,255,255,0.78)" opacity="${overlayOpacity}" />`
        );
      }
    }
    overlay = dots.join('');
  } else {
    overlay = `<path d="${pathD}" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="${Math.max(8, el.strokeWidth * 2.5).toFixed(1)}" stroke-dasharray="4 8" stroke-linecap="butt" opacity="${overlayOpacity}" />`;
  }

  return `<g data-washi-pattern="${pattern}"><path d="${pathD}" fill="none" stroke="${safeColor}" stroke-width="${bandW}" stroke-linecap="butt" stroke-linejoin="round" opacity="${baseOpacity}" />${overlay}</g>`;
}

export function freedrawToSvgFragment(
  el: ExcalidrawElement,
  opacity: number,
  options?: { isDark?: boolean }
): string {
  if (el.type !== 'freedraw' || !el.points || el.points.length < 2) return '';
  const safeColor = sanitizeSvgColor(el.strokeColor);
  if (!el.brushStyle && !el.isHighlighter) {
    const d = el.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${el.x + p.x} ${el.y + p.y}`).join(' ');
    const strokeW = el.strokeWidth + 1;
    return `<path d="${d}" fill="none" stroke="${safeColor}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}" />`;
  }

  const brush = el.isHighlighter || el.brushStyle === 'highlighter'
    ? 'highlighter'
    : el.brushStyle || 'fineliner';

  if (brush === 'washi') {
    return renderWashiSvgFragment(el, opacity);
  }

  if (brush === 'highlighter') {
    const d = buildSmoothInkSvgPath(el.points, el.x, el.y);
    const sw = Math.max(16, el.strokeWidth * 5);
    const isDark = options?.isDark === true;
    const blend = isDark ? 'screen' : 'multiply';
    const hlOpacity = (opacity * (isDark ? 0.42 : 0.36)).toFixed(3);
    return `<path d="${d}" fill="none" stroke="${safeColor}" stroke-width="${sw}" stroke-linecap="butt" stroke-linejoin="round" opacity="${hlOpacity}" style="mix-blend-mode:${blend}" />`;
  }

  if (brush === 'calligraphy' || brush === 'fineliner' || brush === 'marker') {
    const outline = computeChiselInkOutline(
      el.points,
      brush === 'calligraphy' ? el.strokeWidth * 1.15 : el.strokeWidth,
      el.pointPressures,
      brush
    );
    if (outline.length >= 4) {
      const d =
        outline
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(el.x + p.x).toFixed(2)} ${(el.y + p.y).toFixed(2)}`)
          .join(' ') + ' Z';
      const effOp = brush === 'marker' ? opacity * 0.88 : opacity;
      return `<path d="${d}" fill="${safeColor}" stroke="none" opacity="${effOp.toFixed(3)}" />`;
    }
  }

  const d = buildSmoothInkSvgPath(el.points, el.x, el.y);
  const sw =
    brush === 'marker'
      ? Math.max(6, el.strokeWidth * 2.4)
      : Math.max(1, el.strokeWidth);
  const effOp = brush === 'marker' ? opacity * 0.88 : opacity;
  return `<path d="${d}" fill="none" stroke="${safeColor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${effOp.toFixed(3)}" />`;
}

function cleanHex6(hex: string | undefined, fallback = '1E293B'): string {
  const raw = (hex || '').trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return raw
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase();
  }
  return fallback;
}

export function freedrawToPptxShapeXml(opts: {
  element: ExcalidrawElement;
  shapeId: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  slideBounds: { minX: number; minY: number };
}): string {
  const { element: el, shapeId, scale, offsetX, offsetY, slideBounds } = opts;
  if (el.type !== 'freedraw' || !el.points || el.points.length < 2) return '';

  const b = getNormalizedBounds(el);
  const x = Math.max(0, Math.round(offsetX + (b.minX - slideBounds.minX) * scale));
  const y = Math.max(0, Math.round(offsetY + (b.minY - slideBounds.minY) * scale));
  const cx = Math.max(45000, Math.round(b.width * scale));
  const cy = Math.max(45000, Math.round(b.height * scale));

  const spanW = Math.max(1, b.width);
  const spanH = Math.max(1, b.height);
  const simplified = el.points.length > 48 ? simplifyPolylineRDP(el.points, 1.5) : el.points;
  const cmds = simplified
    .map((p, idx) => {
      const lx = Math.max(0, Math.min(10000, Math.round(((el.x + p.x - b.minX) / spanW) * 10000)));
      const ly = Math.max(0, Math.min(10000, Math.round(((el.y + p.y - b.minY) / spanH) * 10000)));
      const tag = idx === 0 ? 'a:moveTo' : 'a:lnTo';
      return `<${tag}><a:pt x="${lx}" y="${ly}"/></${tag}>`;
    })
    .join('');

  const strokeHex = cleanHex6(el.strokeColor, '111827');
  const isHighlighter = el.isHighlighter || el.brushStyle === 'highlighter';
  const strokePt = isHighlighter
    ? Math.max(10, el.strokeWidth * 4)
    : el.brushStyle === 'marker'
    ? Math.max(4, el.strokeWidth * 2)
    : Math.max(1.25, el.strokeWidth);
  const lineEmu = Math.round(strokePt * 12700);
  const alphaXml = isHighlighter ? '<a:alpha val="38000"/>' : '';

  return `
      <p:sp>
        <p:nvSpPr><p:cNvPr id="${shapeId}" name="Ink Stroke ${shapeId}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
          <a:custGeom>
            <a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/>
            <a:rect l="0" t="0" r="10000" b="10000"/>
            <a:pathLst><a:path w="10000" h="10000" stroke="1" fill="none">${cmds}</a:path></a:pathLst>
          </a:custGeom>
          <a:noFill/>
          <a:ln w="${lineEmu}" cap="rnd"><a:solidFill><a:srgbClr val="${strokeHex}">${alphaXml}</a:srgbClr></a:solidFill><a:round/></a:ln>
        </p:spPr>
      </p:sp>`;
}
