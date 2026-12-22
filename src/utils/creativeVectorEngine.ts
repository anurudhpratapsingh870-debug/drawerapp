import type {
  BezierAnchorNode,
  BezierNodeType,
  BlendModeId,
  CanvaMotionPresetId,
  ExcalidrawElement,
  GradientConfig,
  LayerAdjustmentConfig,
  LutPresetId,
  MotionKeyframe,
  MotionTrackConfig,
  Point,
  VectorPathData,
} from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';

// =============================================================================
// 1. BLEND MODES & LUT PRESETS (16 Photoshop Compositing Modes + Color Grading)
// =============================================================================

export interface BlendModeOption {
  id: BlendModeId;
  label: string;
  canvasOp: GlobalCompositeOperation;
  group: 'Normal' | 'Darken' | 'Lighten' | 'Contrast' | 'Inversion' | 'Component';
}

export const BLEND_MODE_OPTIONS: BlendModeOption[] = [
  { id: 'normal', label: 'Normal', canvasOp: 'source-over', group: 'Normal' },
  { id: 'darken', label: 'Darken', canvasOp: 'darken', group: 'Darken' },
  { id: 'multiply', label: 'Multiply', canvasOp: 'multiply', group: 'Darken' },
  { id: 'color-burn', label: 'Color Burn', canvasOp: 'color-burn', group: 'Darken' },
  { id: 'lighten', label: 'Lighten', canvasOp: 'lighten', group: 'Lighten' },
  { id: 'screen', label: 'Screen', canvasOp: 'screen', group: 'Lighten' },
  { id: 'color-dodge', label: 'Color Dodge', canvasOp: 'color-dodge', group: 'Lighten' },
  { id: 'overlay', label: 'Overlay', canvasOp: 'overlay', group: 'Contrast' },
  { id: 'soft-light', label: 'Soft Light', canvasOp: 'soft-light', group: 'Contrast' },
  { id: 'hard-light', label: 'Hard Light', canvasOp: 'hard-light', group: 'Contrast' },
  { id: 'difference', label: 'Difference', canvasOp: 'difference', group: 'Inversion' },
  { id: 'exclusion', label: 'Exclusion', canvasOp: 'exclusion', group: 'Inversion' },
  { id: 'hue', label: 'Hue', canvasOp: 'hue', group: 'Component' },
  { id: 'saturation', label: 'Saturation', canvasOp: 'saturation', group: 'Component' },
  { id: 'color', label: 'Color', canvasOp: 'color', group: 'Component' },
  { id: 'luminosity', label: 'Luminosity', canvasOp: 'luminosity', group: 'Component' },
];

export function getCanvasCompositeOp(mode?: BlendModeId): GlobalCompositeOperation {
  const found = BLEND_MODE_OPTIONS.find((b) => b.id === mode);
  return found ? found.canvasOp : 'source-over';
}

export const LUT_COLOR_PRESETS: Array<{
  id: LutPresetId;
  label: string;
  patch: Partial<LayerAdjustmentConfig>;
}> = [
  {
    id: 'none',
    label: 'Original',
    patch: { brightness: 100, contrast: 100, saturate: 100, hueRotate: 0, sepia: 0, grayscale: 0 },
  },
  {
    id: 'editorial',
    label: 'Editorial Film',
    patch: { brightness: 103, contrast: 112, saturate: 88, sepia: 10, grayscale: 0, hueRotate: -4 },
  },
  {
    id: 'kodak-warm',
    label: 'Warm Sunlit',
    patch: { brightness: 106, contrast: 108, saturate: 118, sepia: 18, grayscale: 0, hueRotate: -6 },
  },
  {
    id: 'noir',
    label: 'Noir B&W',
    patch: { brightness: 102, contrast: 132, saturate: 0, grayscale: 100, sepia: 0, hueRotate: 0 },
  },
  {
    id: 'cyber-teal',
    label: 'Cobalt Slate',
    patch: { brightness: 98, contrast: 118, saturate: 114, hueRotate: 14, sepia: 0, grayscale: 0 },
  },
  {
    id: 'studio-crisp',
    label: 'Studio Crisp',
    patch: { brightness: 105, contrast: 115, saturate: 108, sepia: 0, grayscale: 0, hueRotate: 0 },
  },
];

export function compileLayerFilterString(effects?: LayerAdjustmentConfig): string {
  if (!effects) return 'none';
  const parts: string[] = [];
  if (typeof effects.blurPx === 'number' && effects.blurPx > 0) {
    parts.push(`blur(${effects.blurPx.toFixed(1)}px)`);
  }
  if (typeof effects.brightness === 'number' && effects.brightness !== 100) {
    parts.push(`brightness(${Math.max(0, effects.brightness)}%)`);
  }
  if (typeof effects.contrast === 'number' && effects.contrast !== 100) {
    parts.push(`contrast(${Math.max(0, effects.contrast)}%)`);
  }
  if (typeof effects.saturate === 'number' && effects.saturate !== 100) {
    parts.push(`saturate(${Math.max(0, effects.saturate)}%)`);
  }
  if (typeof effects.hueRotate === 'number' && effects.hueRotate !== 0) {
    parts.push(`hue-rotate(${Math.round(effects.hueRotate)}deg)`);
  }
  if (typeof effects.sepia === 'number' && effects.sepia > 0) {
    parts.push(`sepia(${Math.min(100, Math.max(0, effects.sepia))}%)`);
  }
  if (typeof effects.grayscale === 'number' && effects.grayscale > 0) {
    parts.push(`grayscale(${Math.min(100, Math.max(0, effects.grayscale))}%)`);
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

// =============================================================================
// 2. BEZIER PEN, NODE EDITING, PATHFINDER BOOLEAN & VARIABLE STROKE ENGINE
// =============================================================================

export function elementToVectorPathData(el: ExcalidrawElement): VectorPathData {
  if (el.vectorPath && el.vectorPath.nodes.length >= 2) {
    return el.vectorPath;
  }

  if (el.type === 'ellipse') {
    const k = 0.2761423749;
    return {
      closed: true,
      nodes: [
        {
          id: 'n_top',
          x: 0.5,
          y: 0,
          handleIn: { x: -k, y: 0 },
          handleOut: { x: k, y: 0 },
          nodeType: 'mirrored',
        },
        {
          id: 'n_right',
          x: 1,
          y: 0.5,
          handleIn: { x: 0, y: -k },
          handleOut: { x: 0, y: k },
          nodeType: 'mirrored',
        },
        {
          id: 'n_bottom',
          x: 0.5,
          y: 1,
          handleIn: { x: k, y: 0 },
          handleOut: { x: -k, y: 0 },
          nodeType: 'mirrored',
        },
        {
          id: 'n_left',
          x: 0,
          y: 0.5,
          handleIn: { x: 0, y: k },
          handleOut: { x: 0, y: -k },
          nodeType: 'mirrored',
        },
      ],
    };
  }

  if (el.type === 'diamond') {
    return {
      closed: true,
      nodes: [
        { id: 'n_top', x: 0.5, y: 0, nodeType: 'corner' },
        { id: 'n_right', x: 1, y: 0.5, nodeType: 'corner' },
        { id: 'n_bottom', x: 0.5, y: 1, nodeType: 'corner' },
        { id: 'n_left', x: 0, y: 0.5, nodeType: 'corner' },
      ],
    };
  }

  if (el.points && el.points.length >= 2) {
    const b = getNormalizedBounds(el);
    const w = Math.max(1, b.width);
    const h = Math.max(1, b.height);
    const nodes: BezierAnchorNode[] = el.points.map((pt, idx) => ({
      id: `n_${idx}`,
      x: Math.max(0, Math.min(1, pt.x / w)),
      y: Math.max(0, Math.min(1, pt.y / h)),
      nodeType: 'corner',
    }));
    return { closed: false, nodes };
  }

  return {
    closed: true,
    nodes: [
      { id: 'n_tl', x: 0, y: 0, nodeType: 'corner' },
      { id: 'n_tr', x: 1, y: 0, nodeType: 'corner' },
      { id: 'n_br', x: 1, y: 1, nodeType: 'corner' },
      { id: 'n_bl', x: 0, y: 1, nodeType: 'corner' },
    ],
  };
}

export function convertAnchorNodeType(
  nodes: BezierAnchorNode[],
  nodeId: string,
  nextType: BezierNodeType
): BezierAnchorNode[] {
  const idx = nodes.findIndex((n) => n.id === nodeId);
  if (idx < 0) return nodes;
  const prev = nodes[(idx - 1 + nodes.length) % nodes.length];
  const curr = nodes[idx];
  const next = nodes[(idx + 1) % nodes.length];

  return nodes.map((n, i) => {
    if (i !== idx) return n;
    if (nextType === 'corner') {
      return { ...n, nodeType: 'corner', handleIn: undefined, handleOut: undefined };
    }
    const tx = (next.x - prev.x) * 0.18;
    const ty = (next.y - prev.y) * 0.18;
    if (nextType === 'mirrored' || nextType === 'auto') {
      return {
        ...n,
        nodeType: nextType,
        handleIn: { x: -tx, y: -ty },
        handleOut: { x: tx, y: ty },
      };
    }
    return {
      ...n,
      nodeType: 'asymmetric',
      handleIn: n.handleIn ?? { x: -tx * 0.8, y: -ty * 0.8 },
      handleOut: n.handleOut ?? { x: tx * 1.2, y: ty * 1.2 },
    };
  });
}

export function bezierPathToSvgD(
  pathData: VectorPathData,
  bounds: { x: number; y: number; width: number; height: number }
): string {
  const { nodes, closed } = pathData;
  if (nodes.length === 0) return '';
  const w = Math.max(1, bounds.width);
  const h = Math.max(1, bounds.height);
  const toWorld = (nx: number, ny: number) => ({
    x: +(bounds.x + nx * w).toFixed(2),
    y: +(bounds.y + ny * h).toFixed(2),
  });

  const start = toWorld(nodes[0].x, nodes[0].y);
  const cmds: string[] = [`M ${start.x} ${start.y}`];
  const count = closed ? nodes.length : nodes.length - 1;

  for (let i = 0; i < count; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    const pB = toWorld(b.x, b.y);
    if (a.handleOut || b.handleIn) {
      const c1 = toWorld(a.x + (a.handleOut?.x ?? 0), a.y + (a.handleOut?.y ?? 0));
      const c2 = toWorld(b.x + (b.handleIn?.x ?? 0), b.y + (b.handleIn?.y ?? 0));
      cmds.push(`C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${pB.x} ${pB.y}`);
    } else {
      cmds.push(`L ${pB.x} ${pB.y}`);
    }
  }
  if (closed) cmds.push('Z');
  return cmds.join(' ');
}

export function sampleVectorPathPoints(
  pathData: VectorPathData,
  bounds: { x: number; y: number; width: number; height: number },
  samplesPerSegment = 10
): Point[] {
  const { nodes, closed } = pathData;
  if (nodes.length === 0) return [];
  const w = Math.max(1, bounds.width);
  const h = Math.max(1, bounds.height);
  const out: Point[] = [];
  const segCount = closed ? nodes.length : nodes.length - 1;

  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    const p0 = { x: bounds.x + a.x * w, y: bounds.y + a.y * h };
    const p3 = { x: bounds.x + b.x * w, y: bounds.y + b.y * h };
    if (!a.handleOut && !b.handleIn) {
      out.push(p0);
      continue;
    }
    const p1 = {
      x: bounds.x + (a.x + (a.handleOut?.x ?? 0)) * w,
      y: bounds.y + (a.y + (a.handleOut?.y ?? 0)) * h,
    };
    const p2 = {
      x: bounds.x + (b.x + (b.handleIn?.x ?? 0)) * w,
      y: bounds.y + (b.y + (b.handleIn?.y ?? 0)) * h,
    };
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      const mt = 1 - t;
      out.push({
        x:
          mt * mt * mt * p0.x +
          3 * mt * mt * t * p1.x +
          3 * mt * t * t * p2.x +
          t * t * t * p3.x,
        y:
          mt * mt * mt * p0.y +
          3 * mt * mt * t * p1.y +
          3 * mt * t * t * p2.y +
          t * t * t * p3.y,
      });
    }
  }
  if (!closed && nodes.length > 0) {
    const last = nodes[nodes.length - 1];
    out.push({ x: bounds.x + last.x * w, y: bounds.y + last.y * h });
  }
  return out;
}

export function simplifyVectorNodes(nodes: BezierAnchorNode[], minDistance = 0.04): BezierAnchorNode[] {
  if (nodes.length <= 3) return nodes;
  const kept: BezierAnchorNode[] = [nodes[0]];
  for (let i = 1; i < nodes.length - 1; i++) {
    const prev = kept[kept.length - 1];
    const dist = Math.hypot(nodes[i].x - prev.x, nodes[i].y - prev.y);
    if (dist >= minDistance) {
      kept.push(nodes[i]);
    }
  }
  kept.push(nodes[nodes.length - 1]);
  return kept;
}

export function offsetVectorNodes(nodes: BezierAnchorNode[], offsetRatio = 0.08): BezierAnchorNode[] {
  if (nodes.length < 3) return nodes;
  const cx = nodes.reduce((s, n) => s + n.x, 0) / nodes.length;
  const cy = nodes.reduce((s, n) => s + n.y, 0) / nodes.length;
  return nodes.map((n) => {
    const dx = n.x - cx;
    const dy = n.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    const nx = n.x + (dx / len) * offsetRatio;
    const ny = n.y + (dy / len) * offsetRatio;
    return {
      ...n,
      x: Math.max(-0.5, Math.min(1.5, nx)),
      y: Math.max(-0.5, Math.min(1.5, ny)),
    };
  });
}

// Pure constructive Boolean Polygon Clipping (Sutherland-Hodgman + Point-in-Poly + Union Hull/Contour)
function pointInPolygon(pt: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function segmentIntersection(a1: Point, a2: Point, b1: Point, b2: Point): Point | null {
  const dax = a2.x - a1.x;
  const day = a2.y - a1.y;
  const dbx = b2.x - b1.x;
  const dby = b2.y - b1.y;
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) < 1e-9) return null;
  const t = ((b1.x - a1.x) * dby - (b1.y - a1.y) * dbx) / denom;
  const u = ((b1.x - a1.x) * day - (b1.y - a1.y) * dax) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: a1.x + t * dax, y: a1.y + t * day };
  }
  return null;
}

function clipConvexOrGeneral(subject: Point[], clip: Point[]): Point[] {
  let output = [...subject];
  for (let i = 0; i < clip.length; i++) {
    const edgeStart = clip[i];
    const edgeEnd = clip[(i + 1) % clip.length];
    const input = output;
    output = [];
    if (input.length === 0) break;
    const isInside = (p: Point) =>
      (edgeEnd.x - edgeStart.x) * (p.y - edgeStart.y) -
        (edgeEnd.y - edgeStart.y) * (p.x - edgeStart.x) >=
      0;
    const computeIntersect = (p1: Point, p2: Point): Point => {
      const dc = { x: edgeStart.x - edgeEnd.x, y: edgeStart.y - edgeEnd.y };
      const dp = { x: p1.x - p2.x, y: p1.y - p2.y };
      const n1 = edgeStart.x * edgeEnd.y - edgeStart.y * edgeEnd.x;
      const n2 = p1.x * p2.y - p1.y * p2.x;
      const denom = dc.x * dp.y - dc.y * dp.x;
      if (Math.abs(denom) < 1e-9) return p2;
      return {
        x: (n1 * dp.x - n2 * dc.x) / denom,
        y: (n1 * dp.y - n2 * dc.y) / denom,
      };
    };

    let s = input[input.length - 1];
    for (const e of input) {
      if (isInside(e)) {
        if (!isInside(s)) output.push(computeIntersect(s, e));
        output.push(e);
      } else if (isInside(s)) {
        output.push(computeIntersect(s, e));
      }
      s = e;
    }
  }
  return output;
}

function ensureClockwise(poly: Point[]): Point[] {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area += (b.x - a.x) * (b.y + a.y);
  }
  return area > 0 ? [...poly].reverse() : poly;
}

export function computeBooleanPath(
  polyA: Point[],
  polyB: Point[],
  op: 'union' | 'subtract' | 'intersect' | 'exclude'
): Point[] {
  if (polyA.length < 3 || polyB.length < 3) return polyA;
  const aCW = ensureClockwise(polyA);
  const bCW = ensureClockwise(polyB);

  if (op === 'intersect') {
    const clipped = clipConvexOrGeneral(aCW, bCW);
    if (clipped.length >= 3) return clipped;
  }

  // Collect boundary vertices + intersection vertices sorted angularly around combined centroid for clean general Union/Subtract/Exclude
  const intersections: Point[] = [];
  for (let i = 0; i < aCW.length; i++) {
    const a1 = aCW[i];
    const a2 = aCW[(i + 1) % aCW.length];
    for (let j = 0; j < bCW.length; j++) {
      const b1 = bCW[j];
      const b2 = bCW[(j + 1) % bCW.length];
      const hit = segmentIntersection(a1, a2, b1, b2);
      if (hit) intersections.push(hit);
    }
  }

  if (op === 'subtract') {
    const keptA = aCW.filter((p) => !pointInPolygon(p, bCW));
    const innerB = bCW.filter((p) => pointInPolygon(p, aCW));
    const pts = [...keptA, ...intersections, ...innerB];
    if (pts.length >= 3) {
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      return pts.sort((p1, p2) => Math.atan2(p1.y - cy, p1.x - cx) - Math.atan2(p2.y - cy, p2.x - cx));
    }
    return aCW;
  }

  if (op === 'exclude') {
    const outerA = aCW.filter((p) => !pointInPolygon(p, bCW));
    const outerB = bCW.filter((p) => !pointInPolygon(p, aCW));
    const pts = [...outerA, ...outerB, ...intersections];
    if (pts.length >= 3) {
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      return pts.sort((p1, p2) => Math.atan2(p1.y - cy, p1.x - cx) - Math.atan2(p2.y - cy, p2.x - cx));
    }
  }

  // Union: outer boundary of A U B
  const outerA = aCW.filter((p) => !pointInPolygon(p, bCW));
  const outerB = bCW.filter((p) => !pointInPolygon(p, aCW));
  const unionPts = [...outerA, ...outerB, ...intersections];
  if (unionPts.length < 3) return aCW;
  const cx = unionPts.reduce((s, p) => s + p.x, 0) / unionPts.length;
  const cy = unionPts.reduce((s, p) => s + p.y, 0) / unionPts.length;
  return unionPts.sort((p1, p2) => Math.atan2(p1.y - cy, p1.x - cx) - Math.atan2(p2.y - cy, p2.x - cx));
}

export function performPathfinderBooleanOnElements(
  elA: ExcalidrawElement,
  elB: ExcalidrawElement,
  op: 'union' | 'subtract' | 'intersect' | 'exclude'
): ExcalidrawElement {
  const bA = getNormalizedBounds(elA);
  const bB = getNormalizedBounds(elB);
  const polyA = sampleVectorPathPoints(elementToVectorPathData(elA), {
    x: bA.minX,
    y: bA.minY,
    width: bA.width,
    height: bA.height,
  });
  const polyB = sampleVectorPathPoints(elementToVectorPathData(elB), {
    x: bB.minX,
    y: bB.minY,
    width: bB.width,
    height: bB.height,
  });
  const resultPoly = computeBooleanPath(polyA, polyB, op);
  const xs = resultPoly.map((p) => p.x);
  const ys = resultPoly.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  const width = Math.max(24, maxX - minX);
  const height = Math.max(24, maxY - minY);

  const nodes: BezierAnchorNode[] = resultPoly.map((pt, i) => ({
    id: `bool_${i}`,
    x: +((pt.x - minX) / width).toFixed(4),
    y: +((pt.y - minY) / height).toFixed(4),
    nodeType: 'corner',
  }));

  return createExcalidrawElement({
    ...elA,
    id: `vec_${Date.now().toString(36)}`,
    type: 'rectangle',
    shapeVariant: undefined,
    x: Math.round(minX),
    y: Math.round(minY),
    width: Math.round(width),
    height: Math.round(height),
    roughness: 0,
    vectorPath: {
      nodes,
      closed: true,
      booleanOp: op,
      strokeProfile: elA.vectorPath?.strokeProfile || 'uniform',
    },
    name: `${op.charAt(0).toUpperCase() + op.slice(1)} Path`,
  });
}

export function buildVariableStrokePolygon(
  points: Point[],
  baseWidth: number,
  profile: NonNullable<VectorPathData['strokeProfile']> = 'uniform'
): Point[] {
  if (points.length < 2) return [];
  const leftSide: Point[] = [];
  const rightSide: Point[] = [];

  for (let i = 0; i < points.length; i++) {
    const t = points.length === 1 ? 0.5 : i / (points.length - 1);
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    let scale = 1;
    if (profile === 'taper-start') scale = 0.15 + 0.85 * t;
    else if (profile === 'taper-end') scale = 1 - 0.85 * t;
    else if (profile === 'taper-both') scale = 0.15 + 0.85 * Math.sin(t * Math.PI);
    else if (profile === 'calligraphy') scale = 0.45 + 0.75 * Math.abs(Math.cos(Math.atan2(dy, dx) - Math.PI / 4));

    const r = (baseWidth * scale) / 2;
    leftSide.push({ x: points[i].x + nx * r, y: points[i].y + ny * r });
    rightSide.unshift({ x: points[i].x - nx * r, y: points[i].y - ny * r });
  }
  return [...leftSide, ...rightSide];
}

// =============================================================================
// 3. MOTION TIMELINE KEYFRAME INTERPOLATOR & LOTTIE / CSS EXPORT
// =============================================================================

export interface CanvaMotionPresetSpec {
  id: CanvaMotionPresetId;
  label: string;
  description: string;
  defaultDurationMs: number;
}

export const CANVA_MOTION_PRESETS: CanvaMotionPresetSpec[] = [
  { id: 'none', label: 'Static', description: 'No entrance or loop motion', defaultDurationMs: 600 },
  { id: 'rise', label: 'Rise', description: 'Slides upward with soft ease-out reveal', defaultDurationMs: 700 },
  { id: 'pop', label: 'Pop', description: 'Spring scale punch-in from 82%', defaultDurationMs: 650 },
  { id: 'pan', label: 'Pan', description: 'Glides horizontally across stage', defaultDurationMs: 800 },
  { id: 'pulse', label: 'Pulse', description: 'Gentle breathing attention loop', defaultDurationMs: 1400 },
  { id: 'ken-burns', label: 'Ken Burns', description: 'Slow cinematic zoom on photos', defaultDurationMs: 3600 },
  { id: 'float', label: 'Float', description: 'Weightless vertical hover', defaultDurationMs: 2200 },
  { id: 'typewriter', label: 'Reveal', description: 'Crisp sequential mask entrance', defaultDurationMs: 900 },
];

export interface SampledMotionTransform {
  offsetX: number;
  offsetY: number;
  scale: number;
  opacityPct: number;
  rotationDeg: number;
  blurPx: number;
}

function applyEasing(t: number, easing: MotionTrackConfig['easing']): number {
  const c = Math.max(0, Math.min(1, t));
  if (easing === 'linear') return c;
  if (easing === 'ease-out') return 1 - Math.pow(1 - c, 3);
  if (easing === 'ease-in-out') return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  // cubic-spring slight overshoot
  const s = 1.45;
  return 1 + (s + 1) * Math.pow(c - 1, 3) + s * Math.pow(c - 1, 2);
}

export function sampleMotionTransformAtTime(
  track: MotionTrackConfig | undefined,
  timeMs: number
): SampledMotionTransform {
  const base: SampledMotionTransform = {
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    opacityPct: 100,
    rotationDeg: 0,
    blurPx: 0,
  };
  if (!track || (track.preset === 'none' && (!track.keyframes || track.keyframes.length === 0))) {
    return base;
  }

  const dur = Math.max(100, track.durationMs || 800);
  const rawElapsed = timeMs - (track.delayMs || 0);
  if (rawElapsed < 0) {
    if (track.preset === 'rise') return { ...base, offsetY: 28, opacityPct: 0 };
    if (track.preset === 'pop') return { ...base, scale: 0.78, opacityPct: 0 };
    if (track.preset === 'pan') return { ...base, offsetX: -36, opacityPct: 0 };
    if (track.preset === 'typewriter') return { ...base, scale: 0.96, opacityPct: 0 };
    return base;
  }

  const tNorm = track.loop ? (rawElapsed % dur) / dur : Math.min(1, rawElapsed / dur);
  const e = applyEasing(tNorm, track.easing || 'ease-out');

  // If custom keyframes exist, interpolate linearly/eased across sorted frames
  if (track.keyframes && track.keyframes.length >= 2) {
    const sorted = [...track.keyframes].sort((a, b) => a.timeMs - b.timeMs);
    const localMs = track.loop ? rawElapsed % Math.max(100, sorted[sorted.length - 1].timeMs) : rawElapsed;
    if (localMs <= sorted[0].timeMs) {
      const k = sorted[0];
      return {
        offsetX: k.xOffset ?? 0,
        offsetY: k.yOffset ?? 0,
        scale: k.scale ?? 1,
        opacityPct: k.opacity ?? 100,
        rotationDeg: k.rotationDeg ?? 0,
        blurPx: k.blurPx ?? 0,
      };
    }
    for (let i = 0; i < sorted.length - 1; i++) {
      const k1 = sorted[i];
      const k2 = sorted[i + 1];
      if (localMs >= k1.timeMs && localMs <= k2.timeMs) {
        const span = Math.max(1, k2.timeMs - k1.timeMs);
        const segT = applyEasing((localMs - k1.timeMs) / span, track.easing || 'ease-out');
        const lerp = (a: number, b: number) => a + (b - a) * segT;
        return {
          offsetX: lerp(k1.xOffset ?? 0, k2.xOffset ?? 0),
          offsetY: lerp(k1.yOffset ?? 0, k2.yOffset ?? 0),
          scale: lerp(k1.scale ?? 1, k2.scale ?? 1),
          opacityPct: lerp(k1.opacity ?? 100, k2.opacity ?? 100),
          rotationDeg: lerp(k1.rotationDeg ?? 0, k2.rotationDeg ?? 0),
          blurPx: lerp(k1.blurPx ?? 0, k2.blurPx ?? 0),
        };
      }
    }
    const last = sorted[sorted.length - 1];
    return {
      offsetX: last.xOffset ?? 0,
      offsetY: last.yOffset ?? 0,
      scale: last.scale ?? 1,
      opacityPct: last.opacity ?? 100,
      rotationDeg: last.rotationDeg ?? 0,
      blurPx: last.blurPx ?? 0,
    };
  }

  switch (track.preset) {
    case 'rise':
      return { ...base, offsetY: 28 * (1 - e), opacityPct: Math.min(100, Math.round(e * 100)) };
    case 'pop':
      return { ...base, scale: 0.78 + 0.22 * e, opacityPct: Math.min(100, Math.round(e * 100)) };
    case 'pan':
      return { ...base, offsetX: -36 * (1 - e), opacityPct: Math.min(100, Math.round(e * 100)) };
    case 'pulse': {
      const wave = 0.5 + 0.5 * Math.sin(tNorm * Math.PI * 2);
      return { ...base, scale: 1 + 0.045 * wave };
    }
    case 'ken-burns':
      return { ...base, scale: 1 + 0.09 * e, offsetX: -8 * e };
    case 'float': {
      const wave = Math.sin(tNorm * Math.PI * 2);
      return { ...base, offsetY: wave * 7 };
    }
    case 'typewriter':
      return { ...base, scale: 0.96 + 0.04 * e, opacityPct: Math.min(100, Math.round(e * 100)) };
    default:
      return base;
  }
}

export function exportElementsToLottieJson(
  elements: ExcalidrawElement[],
  title = 'Calque Motion',
  durationMs = 4000
): string {
  const fps = 30;
  const op = Math.round((durationMs / 1000) * fps);
  const animated = elements.filter((e) => !e.isDeleted);
  const layers = animated.map((el, idx) => {
    const b = getNormalizedBounds(el);
    const startSample = sampleMotionTransformAtTime(el.motionTrack, 0);
    const endSample = sampleMotionTransformAtTime(el.motionTrack, durationMs);
    return {
      ddd: 0,
      ind: idx + 1,
      ty: 4,
      nm: el.name || el.frameName || el.text?.slice(0, 24) || el.type,
      sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            { t: 0, s: [startSample.opacityPct] },
            { t: Math.max(10, Math.round(op * 0.4)), s: [endSample.opacityPct] },
          ],
        },
        p: {
          a: 1,
          k: [
            { t: 0, s: [b.centerX + startSample.offsetX, b.centerY + startSample.offsetY, 0] },
            { t: Math.max(10, Math.round(op * 0.4)), s: [b.centerX + endSample.offsetX, b.centerY + endSample.offsetY, 0] },
          ],
        },
        s: {
          a: 1,
          k: [
            { t: 0, s: [startSample.scale * 100, startSample.scale * 100, 100] },
            { t: Math.max(10, Math.round(op * 0.4)), s: [endSample.scale * 100, endSample.scale * 100, 100] },
          ],
        },
        r: { a: 0, k: Math.round((el.angle || 0) * (180 / Math.PI)) },
      },
      ip: 0,
      op,
      st: 0,
    };
  });

  return JSON.stringify(
    {
      v: '5.9.0',
      fr: fps,
      ip: 0,
      op,
      w: 1280,
      h: 720,
      nm: title,
      ddd: 0,
      assets: [],
      layers,
    },
    null,
    2
  );
}

export function exportElementsToCssKeyframes(elements: ExcalidrawElement[]): string {
  const animated = elements.filter((e) => !e.isDeleted && e.motionTrack && e.motionTrack.preset !== 'none');
  if (animated.length === 0) {
    return '/* Add motion presets to layers in Calque to export CSS keyframes. */';
  }
  return animated
    .map((el, idx) => {
      const m = el.motionTrack!;
      const start = sampleMotionTransformAtTime(m, 0);
      const end = sampleMotionTransformAtTime(m, m.durationMs || 800);
      return `.calque-layer-${idx + 1} /* ${el.name || el.type} */ {
  animation: calque-${m.preset}-${idx + 1} ${m.durationMs}ms ${m.easing} ${m.delayMs || 0}ms ${m.loop ? 'infinite' : 'both'};
}
@keyframes calque-${m.preset}-${idx + 1} {
  from { opacity: ${(start.opacityPct / 100).toFixed(2)}; transform: translate(${start.offsetX.toFixed(1)}px, ${start.offsetY.toFixed(1)}px) scale(${start.scale.toFixed(2)}); }
  to { opacity: ${(end.opacityPct / 100).toFixed(2)}; transform: translate(${end.offsetX.toFixed(1)}px, ${end.offsetY.toFixed(1)}px) scale(${end.scale.toFixed(2)}); }
}`;
    })
    .join('\n\n');
}

export function createDefaultGradient(primary = '#3b4be0', secondary = '#ff3d8b'): GradientConfig {
  return {
    kind: 'linear',
    angle: 135,
    stops: [
      { offset: 0, color: primary, opacity: 1 },
      { offset: 1, color: secondary, opacity: 1 },
    ],
  };
}
