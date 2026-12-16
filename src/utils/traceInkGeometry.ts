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
 * Ramer-Douglas-Peucker polyline simplification keeping corners crisp while removing jitter.
 */
export function simplifyPolylineRDP(points: Point[], epsilon = 1.4): Point[] {
  if (points.length <= 2 || epsilon <= 0) return points.map((p) => ({ x: p.x, y: p.y }));
  let maxDist = 0;
  let splitIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpendicularDistance(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      splitIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplifyPolylineRDP(points.slice(0, splitIdx + 1), epsilon);
    const right = simplifyPolylineRDP(points.slice(splitIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [
    { x: first.x, y: first.y },
    { x: last.x, y: last.y },
  ];
}

/**
 * Stabilizes raw mouse/touch pointer coordinates into a smooth calligraphic path.
 * `smoothingPct` ranges from 0 (raw jitter) to 100 (heavy architectural ink stabilization).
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

  for (let pass = 0; pass < passes; pass++) {
    const nextPts: Point[] = [{ ...working[0] }];
    const nextP: number[] = workingP ? [workingP[0] ?? 0.55] : [];
    for (let i = 1; i < working.length - 1; i++) {
      const prev = working[i - 1];
      const curr = working[i];
      const next = working[i + 1];
      const avgX = (prev.x + next.x) * 0.5;
      const avgY = (prev.y + next.y) * 0.5;
      nextPts.push({
        x: Number((curr.x * (1 - weight) + avgX * weight).toFixed(2)),
        y: Number((curr.y * (1 - weight) + avgY * weight).toFixed(2)),
      });
      if (workingP) {
        const pPrev = workingP[i - 1] ?? 0.55;
        const pCurr = workingP[i] ?? 0.55;
        const pNext = workingP[i + 1] ?? 0.55;
        nextP.push(Number((pCurr * (1 - weight) + ((pPrev + pNext) * 0.5) * weight).toFixed(3)));
      }
    }
    nextPts.push({ ...working[working.length - 1] });
    if (workingP) {
      nextP.push(workingP[workingP.length - 1] ?? 0.55);
      workingP = nextP;
    }
    working = nextPts;
  }

  if (working.length > 14 && !workingP) {
    working = simplifyPolylineRDP(working, 0.55 + (clamped / 100) * 0.75);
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
    brushStyle === 'calligraphy' ? 50 : 35
  );
  if (smoothPts.length < 2) return [];

  const leftEdge: Point[] = [];
  const rightEdge: Point[] = [];
  const nibAngleRad = Math.PI / 5;

  for (let i = 0; i < smoothPts.length; i++) {
    const prev = smoothPts[Math.max(0, i - 1)];
    const curr = smoothPts[i];
    const next = smoothPts[Math.min(smoothPts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;

    const stepDist =
      i > 0 ? Math.hypot(curr.x - smoothPts[i - 1].x, curr.y - smoothPts[i - 1].y) : 4;
    const velocityFactor = Math.max(0.45, Math.min(1.22, 1.15 - stepDist * 0.015));
    const endTaper =
      brushStyle === 'marker'
        ? i === 0 || i === smoothPts.length - 1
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
    const scale = brushStyle === 'marker' ? 1.55 : 0.78;
    const halfW = Math.max(0.65, baseWidth * p * endTaper * chiselBias * scale);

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

export function freedrawToSvgFragment(el: ExcalidrawElement, opacity: number): string {
  if (el.type !== 'freedraw' || !el.points || el.points.length < 2) return '';
  if (!el.brushStyle && !el.isHighlighter) {
    const d = el.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${el.x + p.x} ${el.y + p.y}`).join(' ');
    const strokeW = el.strokeWidth + 1;
    return `<path d="${d}" fill="none" stroke="${el.strokeColor}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}" />`;
  }

  const brush = el.isHighlighter || el.brushStyle === 'highlighter'
    ? 'highlighter'
    : el.brushStyle || 'fineliner';

  if (brush === 'highlighter') {
    const d = el.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(el.x + p.x).toFixed(2)} ${(el.y + p.y).toFixed(2)}`)
      .join(' ');
    const sw = Math.max(16, el.strokeWidth * 5);
    return `<path d="${d}" fill="none" stroke="${el.strokeColor}" stroke-width="${sw}" stroke-linecap="butt" stroke-linejoin="round" opacity="${(opacity * 0.36).toFixed(3)}" />`;
  }

  if (brush === 'calligraphy') {
    const outline = computeChiselInkOutline(
      el.points,
      el.strokeWidth * 1.15,
      el.pointPressures,
      'calligraphy'
    );
    if (outline.length >= 4) {
      const d =
        outline
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(el.x + p.x).toFixed(2)} ${(el.y + p.y).toFixed(2)}`)
          .join(' ') + ' Z';
      return `<path d="${d}" fill="${el.strokeColor}" stroke="none" opacity="${opacity.toFixed(3)}" />`;
    }
  }

  const pts = el.points;
  const parts: string[] = [`M ${(el.x + pts[0].x).toFixed(2)} ${(el.y + pts[0].y).toFixed(2)}`];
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
      parts.push(`L ${(el.x + curr.x).toFixed(2)} ${(el.y + curr.y).toFixed(2)}`);
    } else {
      const mx = ((curr.x + next.x) / 2 + el.x).toFixed(2);
      const my = ((curr.y + next.y) / 2 + el.y).toFixed(2);
      parts.push(`Q ${(el.x + curr.x).toFixed(2)} ${(el.y + curr.y).toFixed(2)} ${mx} ${my}`);
    }
  }
  const last = pts[pts.length - 1];
  parts.push(`L ${(el.x + last.x).toFixed(2)} ${(el.y + last.y).toFixed(2)}`);

  const sw =
    brush === 'marker'
      ? Math.max(6, el.strokeWidth * 2.4)
      : Math.max(1, el.strokeWidth);
  const effOp = brush === 'marker' ? opacity * 0.88 : opacity;
  return `<path d="${parts.join(' ')}" fill="none" stroke="${el.strokeColor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${effOp.toFixed(3)}" />`;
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
