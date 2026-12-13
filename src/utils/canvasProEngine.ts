import {
  ExcalidrawElement,
  Point,
  PortSide,
  ShapeVariant,
  HistoryCheckpoint,
  TableData,
} from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';
import { recomputeBoundArrows } from './excalidrawGeometry';

// =============================================================================
// 1. EXPANDED CURATED PALETTES (24+ Architectural, Ink, & Vibrant Swatches)
// =============================================================================

export interface ColorPaletteGroup {
  id: string;
  label: string;
  strokes: string[];
  fills: string[];
}

export const CURATED_COLOR_GROUPS: ColorPaletteGroup[] = [
  {
    id: 'architect',
    label: 'Architectural',
    strokes: ['#14171a', '#495057', '#254edb', '#168052', '#c97a16', '#d13b3b'],
    fills: ['transparent', '#ffffff', '#dbe7ff', '#d7f4e6', '#fef1d6', '#fde2e2'],
  },
  {
    id: 'editorial',
    label: 'Editorial',
    strokes: ['#312e81', '#6d28d9', '#be185d', '#0f766e', '#9a3412', '#3f6212'],
    fills: ['#e0e7ff', '#ede9fe', '#fce7f3', '#ccfbf1', '#ffedd5', '#ecfccb'],
  },
  {
    id: 'vivid',
    label: 'Vivid Accent',
    strokes: ['#0284c7', '#2563eb', '#9333ea', '#e11d48', '#ea580c', '#059669'],
    fills: ['#bae6fd', '#bfdbfe', '#e9d5ff', '#fecdd3', '#fed7aa', '#a7f3d0'],
  },
  {
    id: 'earth',
    label: 'Warm Earth',
    strokes: ['#292524', '#57534e', '#78350f', '#065f46', '#1e3a8a', '#881337'],
    fills: ['#f5f5f4', '#e7e5e4', '#fef3c7', '#d1fae5', '#dbeafe', '#ffe4e6'],
  },
];

export const PRO_STROKE_PALETTE: string[] = CURATED_COLOR_GROUPS.flatMap((g) => g.strokes);
export const PRO_FILL_PALETTE: string[] = CURATED_COLOR_GROUPS.flatMap((g) => g.fills);

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function normalizeHexInput(value: string): string | null {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toLowerCase()}`;
  if (/^#?[0-9a-fA-F]{3}$/.test(trimmed)) {
    const c = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
    return `#${c[0]}${c[0]}${c[1]}${c[1]}${c[2]}${c[2]}`.toLowerCase();
  }
  return null;
}

// =============================================================================
// 2. MAGNETIC PORTS, QUICK-SPAWN HANDLES & INTERACTIVE CONNECTOR BENDING
// =============================================================================

export interface MagneticPort {
  elementId: string;
  side: PortSide;
  point: Point;
}

export function getElementPorts(el: ExcalidrawElement): MagneticPort[] {
  const b = getNormalizedBounds(el);
  return [
    { elementId: el.id, side: 'top', point: { x: b.centerX, y: b.minY } },
    { elementId: el.id, side: 'right', point: { x: b.maxX, y: b.centerY } },
    { elementId: el.id, side: 'bottom', point: { x: b.centerX, y: b.maxY } },
    { elementId: el.id, side: 'left', point: { x: b.minX, y: b.centerY } },
    { elementId: el.id, side: 'center', point: { x: b.centerX, y: b.centerY } },
  ];
}

export function findNearestMagneticPort(
  worldPoint: Point,
  elements: ExcalidrawElement[],
  excludeIds: Set<string> = new Set(),
  snapRadius = 26
): MagneticPort | null {
  let best: MagneticPort | null = null;
  let bestDist = snapRadius;

  for (const el of elements) {
    if (
      el.isDeleted ||
      excludeIds.has(el.id) ||
      el.type === 'arrow' ||
      el.type === 'line' ||
      el.type === 'freedraw' ||
      el.type === 'frame'
    ) {
      continue;
    }
    const ports = getElementPorts(el);
    for (const port of ports) {
      const dist = Math.hypot(worldPoint.x - port.point.x, worldPoint.y - port.point.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = port;
      }
    }
  }
  return best;
}

export interface QuickSpawnHandle {
  side: Exclude<PortSide, 'center'>;
  point: Point;
}

export function getQuickSpawnHandles(el: ExcalidrawElement, offset = 22): QuickSpawnHandle[] {
  const b = getNormalizedBounds(el);
  return [
    { side: 'top', point: { x: b.centerX, y: b.minY - offset } },
    { side: 'right', point: { x: b.maxX + offset, y: b.centerY } },
    { side: 'bottom', point: { x: b.centerX, y: b.maxY + offset } },
    { side: 'left', point: { x: b.minX - offset, y: b.centerY } },
  ];
}

export function createQuickSpawnNodeAndArrow(
  source: ExcalidrawElement,
  side: Exclude<PortSide, 'center'>,
  gap = 96
): { node: ExcalidrawElement; arrow: ExcalidrawElement } {
  const b = getNormalizedBounds(source);
  const w = Math.max(120, Math.min(240, b.width || 168));
  const h = Math.max(64, Math.min(140, b.height || 84));

  let nx = b.minX;
  let ny = b.minY;
  let sx = b.centerX;
  let sy = b.centerY;
  let ex = b.centerX;
  let ey = b.centerY;
  let endPort: PortSide = 'left';

  if (side === 'right') {
    nx = b.maxX + gap;
    ny = b.centerY - h / 2;
    sx = b.maxX + 4;
    sy = b.centerY;
    ex = nx - 4;
    ey = b.centerY;
    endPort = 'left';
  } else if (side === 'left') {
    nx = b.minX - gap - w;
    ny = b.centerY - h / 2;
    sx = b.minX - 4;
    sy = b.centerY;
    ex = nx + w + 4;
    ey = b.centerY;
    endPort = 'right';
  } else if (side === 'bottom') {
    nx = b.centerX - w / 2;
    ny = b.maxY + gap;
    sx = b.centerX;
    sy = b.maxY + 4;
    ex = b.centerX;
    ey = ny - 4;
    endPort = 'top';
  } else {
    nx = b.centerX - w / 2;
    ny = b.minY - gap - h;
    sx = b.centerX;
    sy = b.minY - 4;
    ex = b.centerX;
    ey = ny + h + 4;
    endPort = 'bottom';
  }

  const node = createExcalidrawElement({
    type: source.type === 'sticky' || source.type === 'table' || source.type === 'image' ? 'rectangle' : source.type,
    shapeVariant: source.shapeVariant,
    x: Math.round(nx),
    y: Math.round(ny),
    width: Math.round(w),
    height: Math.round(h),
    strokeColor: source.strokeColor,
    backgroundColor: source.backgroundColor,
    fillStyle: source.fillStyle,
    strokeWidth: source.strokeWidth,
    roughness: source.roughness,
    roundness: source.roundness,
    borderRadius: source.borderRadius,
    fontFamily: source.fontFamily,
    fontSize: source.fontSize,
    text: 'Next Step',
    mindmapParentId: source.id,
  });

  const arrow = createExcalidrawElement({
    type: 'arrow',
    x: Math.round(sx),
    y: Math.round(sy),
    width: Math.round(ex - sx),
    height: Math.round(ey - sy),
    points: [
      { x: 0, y: 0 },
      { x: Math.round(ex - sx), y: Math.round(ey - sy) },
    ],
    strokeColor: source.strokeColor,
    backgroundColor: 'transparent',
    strokeWidth: Math.max(2, source.strokeWidth),
    roughness: source.roughness,
    arrowRouting: 'curved',
    endArrowhead: 'arrow',
    startBinding: { elementId: source.id, focus: 0, gap: 4, port: side },
    endBinding: { elementId: node.id, focus: 0, gap: 4, port: endPort },
  });

  return { node, arrow };
}

export interface ConnectorCurveGeometry {
  start: Point;
  end: Point;
  control: Point; // world coordinates for quadratic curve or elbow bend pivot
  midOnCurve: Point; // exact point at t = 0.5 on the curve (where bend handle sits)
  elbowPoints: Point[]; // polyline for elbow routing
}

interface ObstacleRect {
  id: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function segmentIntersectsRect(a: Point, b: Point, r: ObstacleRect): boolean {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  if (maxX < r.minX || minX > r.maxX || maxY < r.minY || minY > r.maxY) {
    return false;
  }
  // Axis-aligned segments (orthogonal routing)
  if (Math.abs(a.x - b.x) < 0.5) {
    return a.x > r.minX && a.x < r.maxX && maxY > r.minY && minY < r.maxY;
  }
  if (Math.abs(a.y - b.y) < 0.5) {
    return a.y > r.minY && a.y < r.maxY && maxX > r.minX && minX < r.maxX;
  }
  return true;
}

function polylineIntersectsAny(pts: Point[], rects: ObstacleRect[]): boolean {
  for (let i = 0; i < pts.length - 1; i++) {
    for (const r of rects) {
      if (segmentIntersectsRect(pts[i], pts[i + 1], r)) return true;
    }
  }
  return false;
}

function polylineLength(pts: Point[]): number {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    len += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  return len;
}

function simplifyOrthogonalPoints(pts: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of pts) {
    const prev = out[out.length - 1];
    if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 1) continue;
    if (out.length >= 2) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      const sameX = Math.abs(a.x - b.x) < 1 && Math.abs(b.x - p.x) < 1;
      const sameY = Math.abs(a.y - b.y) < 1 && Math.abs(b.y - p.y) < 1;
      if (sameX || sameY) {
        out[out.length - 1] = p;
        continue;
      }
    }
    out.push(p);
  }
  return out;
}

function stubPointForPort(pt: Point, port: PortSide | undefined, stub = 20): Point {
  if (port === 'right') return { x: pt.x + stub, y: pt.y };
  if (port === 'left') return { x: pt.x - stub, y: pt.y };
  if (port === 'top') return { x: pt.x, y: pt.y - stub };
  if (port === 'bottom') return { x: pt.x, y: pt.y + stub };
  return pt;
}

/**
 * Computes a clean orthogonal (90-degree) polyline between start and end that respects
 * bound port exit directions and detours around node bounding boxes (+margin clearance)
 * so connectors never cut through C4 or Cloud architecture boxes.
 */
export function computeOrthogonalRouteWithClearance(
  start: Point,
  end: Point,
  options?: {
    startPort?: PortSide;
    endPort?: PortSide;
    manualControl?: Point | null;
    startElementId?: string;
    endElementId?: string;
    obstacles?: ExcalidrawElement[];
    margin?: number;
  }
): Point[] {
  const margin = options?.margin ?? 18;
  const stub = Math.max(16, margin + 2);
  const sPort = options?.startPort;
  const ePort = options?.endPort;

  // Manual bend handle override preserves direct engineer adjustment
  if (options?.manualControl) {
    const elbowX = options.manualControl.x;
    return simplifyOrthogonalPoints([
      start,
      { x: elbowX, y: start.y },
      { x: elbowX, y: end.y },
      end,
    ]);
  }

  const obstacleRects: ObstacleRect[] = [];
  const endpointRects: ObstacleRect[] = [];
  if (options?.obstacles && options.obstacles.length > 0) {
    for (const obs of options.obstacles) {
      if (
        obs.isDeleted ||
        obs.type === 'arrow' ||
        obs.type === 'line' ||
        obs.type === 'freedraw' ||
        obs.type === 'frame' ||
        obs.type === 'text' ||
        obs.shapeVariant === 'vpc-boundary' ||
        obs.shapeVariant === 'swimlane' ||
        obs.shapeVariant === 'matrix-2x2' ||
        obs.shapeVariant === 'legend-card'
      ) {
        continue;
      }
      const b = getNormalizedBounds(obs);
      const isEndpoint =
        obs.id === options.startElementId || obs.id === options.endElementId;
      // Keep a tighter inner rect for endpoint nodes so stubs exiting their edge don't falsely collide
      const pad = isEndpoint ? 2 : margin;
      const rect: ObstacleRect = {
        id: obs.id,
        minX: b.minX - pad,
        minY: b.minY - pad,
        maxX: b.maxX + pad,
        maxY: b.maxY + pad,
      };
      if (isEndpoint) {
        endpointRects.push(rect);
      } else {
        obstacleRects.push(rect);
      }
    }
  }

  // Fast-path: directly aligned facing ports (e.g. Event Stream -> Primary Store SQL connector)
  // Route straight across without detouring upward whenever no intermediate obstacle blocks the line.
  const isFacingHoriz =
    (sPort === 'right' && ePort === 'left' && end.x >= start.x + 2 && Math.abs(start.y - end.y) <= 4) ||
    (sPort === 'left' && ePort === 'right' && start.x >= end.x + 2 && Math.abs(start.y - end.y) <= 4);
  const isFacingVert =
    (sPort === 'bottom' && ePort === 'top' && end.y >= start.y + 2 && Math.abs(start.x - end.x) <= 4) ||
    (sPort === 'top' && ePort === 'bottom' && start.y >= end.y + 2 && Math.abs(start.x - end.x) <= 4);

  if (isFacingHoriz || isFacingVert) {
    const directLine: Point[] = [start, end];
    if (!polylineIntersectsAny(directLine, obstacleRects)) {
      return directLine;
    }
  }

  // Clamp exit/entry stub length when facing ports have a tight gap so stubs never cross over each other
  const isStartVert = sPort === 'top' || sPort === 'bottom';
  const isEndVert = ePort === 'top' || ePort === 'bottom';
  let effectiveStub = stub;
  if (!isStartVert && !isEndVert) {
    const horizGap = Math.abs(end.x - start.x);
    if (
      (sPort === 'right' && ePort === 'left' && end.x > start.x) ||
      (sPort === 'left' && ePort === 'right' && start.x > end.x)
    ) {
      effectiveStub = Math.max(4, Math.min(stub, horizGap / 2 - 2));
    }
  } else if (isStartVert && isEndVert) {
    const vertGap = Math.abs(end.y - start.y);
    if (
      (sPort === 'bottom' && ePort === 'top' && end.y > start.y) ||
      (sPort === 'top' && ePort === 'bottom' && start.y > end.y)
    ) {
      effectiveStub = Math.max(4, Math.min(stub, vertGap / 2 - 2));
    }
  }

  const allCollisionRects = [...obstacleRects, ...endpointRects];
  const sExit = stubPointForPort(start, sPort, effectiveStub);
  const eEntry = stubPointForPort(end, ePort, effectiveStub);
  const midX = (sExit.x + eEntry.x) / 2;
  const midY = (sExit.y + eEntry.y) / 2;

  const candidates: Point[][] = [];

  if (isStartVert && isEndVert) {
    candidates.push([start, sExit, { x: sExit.x, y: midY }, { x: eEntry.x, y: midY }, eEntry, end]);
    candidates.push([start, sExit, { x: midX, y: sExit.y }, { x: midX, y: eEntry.y }, eEntry, end]);
  } else if (isStartVert && !isEndVert) {
    candidates.push([start, sExit, { x: sExit.x, y: eEntry.y }, eEntry, end]);
    candidates.push([start, sExit, { x: eEntry.x, y: sExit.y }, eEntry, end]);
  } else if (!isStartVert && isEndVert) {
    candidates.push([start, sExit, { x: eEntry.x, y: sExit.y }, eEntry, end]);
    candidates.push([start, sExit, { x: sExit.x, y: eEntry.y }, eEntry, end]);
  } else {
    candidates.push([start, sExit, { x: midX, y: sExit.y }, { x: midX, y: eEntry.y }, eEntry, end]);
    candidates.push([start, sExit, { x: sExit.x, y: midY }, { x: eEntry.x, y: midY }, eEntry, end]);
  }

  // Build bounding detour corridors around any obstructing boxes
  const blocking = allCollisionRects.filter((r) => {
    const segMinX = Math.min(sExit.x, eEntry.x) - margin;
    const segMaxX = Math.max(sExit.x, eEntry.x) + margin;
    const segMinY = Math.min(sExit.y, eEntry.y) - margin;
    const segMaxY = Math.max(sExit.y, eEntry.y) + margin;
    return !(r.maxX < segMinX || r.minX > segMaxX || r.maxY < segMinY || r.minY > segMaxY);
  });

  if (blocking.length > 0) {
    const topCorridor = Math.min(...blocking.map((r) => r.minY)) - margin;
    const bottomCorridor = Math.max(...blocking.map((r) => r.maxY)) + margin;
    const leftCorridor = Math.min(...blocking.map((r) => r.minX)) - margin;
    const rightCorridor = Math.max(...blocking.map((r) => r.maxX)) + margin;

    candidates.push([
      start,
      sExit,
      { x: sExit.x, y: topCorridor },
      { x: eEntry.x, y: topCorridor },
      eEntry,
      end,
    ]);
    candidates.push([
      start,
      sExit,
      { x: sExit.x, y: bottomCorridor },
      { x: eEntry.x, y: bottomCorridor },
      eEntry,
      end,
    ]);
    candidates.push([
      start,
      sExit,
      { x: leftCorridor, y: sExit.y },
      { x: leftCorridor, y: eEntry.y },
      eEntry,
      end,
    ]);
    candidates.push([
      start,
      sExit,
      { x: rightCorridor, y: sExit.y },
      { x: rightCorridor, y: eEntry.y },
      eEntry,
      end,
    ]);
  }

  // Pick shortest collision-free candidate (checking intermediate segments outside the endpoint touch)
  const simplifiedCandidates = candidates.map((c) => simplifyOrthogonalPoints(c));
  const interiorOnly = (pts: Point[]) => {
    if (pts.length > 2) return pts.slice(1, -1);
    // For a 2-point straight segment, inset both ends slightly so touching endpoint ports never self-collide
    if (pts.length === 2) {
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 10) return [];
      const inset = Math.min(6, dist * 0.2);
      const ux = dx / dist;
      const uy = dy / dist;
      return [
        { x: pts[0].x + ux * inset, y: pts[0].y + uy * inset },
        { x: pts[1].x - ux * inset, y: pts[1].y - uy * inset },
      ];
    }
    return pts;
  };

  let bestClean: Point[] | null = null;
  let bestCleanLen = Infinity;
  for (const cand of simplifiedCandidates) {
    const hitsObstacle = polylineIntersectsAny(cand, obstacleRects);
    const hitsEndpoint = polylineIntersectsAny(interiorOnly(cand), endpointRects);
    if (!hitsObstacle && !hitsEndpoint) {
      const len = polylineLength(cand);
      if (len < bestCleanLen) {
        bestCleanLen = len;
        bestClean = cand;
      }
    }
  }

  if (bestClean) return bestClean;

  // Fallback: pick candidate that avoids intermediate obstacles at minimum length
  let bestFallback = simplifiedCandidates[0];
  let bestFallbackLen = Infinity;
  for (const cand of simplifiedCandidates) {
    if (!polylineIntersectsAny(cand, obstacleRects)) {
      const len = polylineLength(cand);
      if (len < bestFallbackLen) {
        bestFallbackLen = len;
        bestFallback = cand;
      }
    }
  }
  return bestFallback;
}

export function computeConnectorGeometry(
  el: ExcalidrawElement,
  obstacles?: ExcalidrawElement[]
): ConnectorCurveGeometry {
  const pts =
    el.points && el.points.length >= 2
      ? el.points
      : [
          { x: 0, y: 0 },
          { x: el.width, y: el.height },
        ];
  const start = { x: el.x + pts[0].x, y: el.y + pts[0].y };
  const end = { x: el.x + pts[pts.length - 1].x, y: el.y + pts[pts.length - 1].y };

  let control: Point;
  if (el.controlPoint) {
    control = { x: el.x + el.controlPoint.x, y: el.y + el.controlPoint.y };
  } else if (el.arrowRouting === 'curved') {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.hypot(dx, dy) || 1;
    const offset = Math.min(72, Math.max(20, dist * 0.22));
    control = {
      x: (start.x + end.x) / 2 - (dy / dist) * offset,
      y: (start.y + end.y) / 2 + (dx / dist) * offset,
    };
  } else {
    control = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  }

  const elbowPoints = computeOrthogonalRouteWithClearance(start, end, {
    startPort: el.startBinding?.port,
    endPort: el.endBinding?.port,
    manualControl: el.controlPoint ? control : null,
    startElementId: el.startBinding?.elementId,
    endElementId: el.endBinding?.elementId,
    obstacles,
  });

  // Compute exact geometric midpoint on the orthogonal polyline
  let elbowMid: Point = { x: control.x, y: (start.y + end.y) / 2 };
  if (elbowPoints.length >= 2) {
    const totalLen = polylineLength(elbowPoints);
    let half = totalLen / 2;
    for (let i = 0; i < elbowPoints.length - 1; i++) {
      const segLen = Math.hypot(
        elbowPoints[i + 1].x - elbowPoints[i].x,
        elbowPoints[i + 1].y - elbowPoints[i].y
      );
      if (half <= segLen || i === elbowPoints.length - 2) {
        const ratio = segLen > 0 ? half / segLen : 0;
        elbowMid = {
          x: elbowPoints[i].x + (elbowPoints[i + 1].x - elbowPoints[i].x) * ratio,
          y: elbowPoints[i].y + (elbowPoints[i + 1].y - elbowPoints[i].y) * ratio,
        };
        break;
      }
      half -= segLen;
    }
  }

  // Quadratic bezier midpoint at t = 0.5: 0.25*P0 + 0.5*C + 0.25*P1
  const midOnCurve =
    el.arrowRouting === 'curved'
      ? {
          x: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
          y: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y,
        }
      : el.arrowRouting === 'elbow'
      ? elbowMid
      : { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };

  return { start, end, control, midOnCurve, elbowPoints };
}

/**
 * Given a desired world point that the curve should pass through at t=0.5,
 * solves for the quadratic Bezier control point relative to element origin (el.x, el.y).
 */
export function controlPointFromCurveMidpoint(
  el: ExcalidrawElement,
  desiredMidWorld: Point
): Point {
  const geom = computeConnectorGeometry(el);
  if (el.arrowRouting === 'elbow') {
    return {
      x: Math.round(desiredMidWorld.x - el.x),
      y: Math.round(desiredMidWorld.y - el.y),
    };
  }
  const cx = 2 * desiredMidWorld.x - 0.5 * (geom.start.x + geom.end.x);
  const cy = 2 * desiredMidWorld.y - 0.5 * (geom.start.y + geom.end.y);
  return { x: Math.round(cx - el.x), y: Math.round(cy - el.y) };
}

export function computePointOnConnector(
  el: ExcalidrawElement,
  tRaw?: number,
  obstacles?: ExcalidrawElement[]
): Point {
  const t = Math.max(0.08, Math.min(0.92, tRaw ?? el.labelPosition ?? 0.5));
  const geom = computeConnectorGeometry(el, obstacles);

  if (el.arrowRouting === 'curved') {
    const mt = 1 - t;
    return {
      x: mt * mt * geom.start.x + 2 * mt * t * geom.control.x + t * t * geom.end.x,
      y: mt * mt * geom.start.y + 2 * mt * t * geom.control.y + t * t * geom.end.y,
    };
  }

  if (el.arrowRouting === 'elbow') {
    const segs = geom.elbowPoints;
    const lengths: number[] = [];
    let total = 0;
    for (let i = 0; i < segs.length - 1; i++) {
      const l = Math.hypot(segs[i + 1].x - segs[i].x, segs[i + 1].y - segs[i].y);
      lengths.push(l);
      total += l;
    }
    if (total < 1) return geom.midOnCurve;
    let target = t * total;
    for (let i = 0; i < lengths.length; i++) {
      if (target <= lengths[i] || i === lengths.length - 1) {
        const localT = lengths[i] > 0 ? target / lengths[i] : 0;
        return {
          x: segs[i].x + (segs[i + 1].x - segs[i].x) * localT,
          y: segs[i].y + (segs[i + 1].y - segs[i].y) * localT,
        };
      }
      target -= lengths[i];
    }
  }

  return {
    x: geom.start.x + (geom.end.x - geom.start.x) * t,
    y: geom.start.y + (geom.end.y - geom.start.y) * t,
  };
}

export function projectPointToConnectorT(el: ExcalidrawElement, worldPoint: Point): number {
  let bestT = 0.5;
  let bestDist = Infinity;
  for (let i = 1; i <= 25; i++) {
    const t = 0.1 + ((i - 1) / 24) * 0.8;
    const pt = computePointOnConnector(el, t);
    const d = Math.hypot(worldPoint.x - pt.x, worldPoint.y - pt.y);
    if (d < bestDist) {
      bestDist = d;
      bestT = t;
    }
  }
  return Number(bestT.toFixed(2));
}

// =============================================================================
// 3. SPECIALIZED ARCHITECTURAL & FLOWCHART SHAPE LIBRARY (11 VARIANTS)
// =============================================================================

export interface StencilDefinition {
  variant: ShapeVariant;
  label: string;
  category: 'Architecture' | 'Flowchart' | 'UI Device' | 'Shapes';
  defaultText: string;
  width: number;
  height: number;
  fill: string;
  stroke: string;
}

export const STENCIL_SHAPE_CATALOG: StencilDefinition[] = [
  { variant: 'cylinder', label: 'Database', category: 'Architecture', defaultText: 'Postgres DB', width: 150, height: 108, fill: '#dbe7ff', stroke: '#254edb' },
  { variant: 'cloud', label: 'Cloud Cluster', category: 'Architecture', defaultText: 'Cloud Edge', width: 184, height: 112, fill: '#e0f2fe', stroke: '#0284c7' },
  { variant: 'actor', label: 'User / Actor', category: 'Architecture', defaultText: 'Customer', width: 108, height: 132, fill: '#f3e8ff', stroke: '#6d28d9' },
  { variant: 'parallelogram', label: 'Data I/O', category: 'Flowchart', defaultText: 'Input / Output', width: 176, height: 84, fill: '#d7f4e6', stroke: '#168052' },
  { variant: 'hexagon', label: 'Prepare / Service', category: 'Flowchart', defaultText: 'Microservice', width: 168, height: 96, fill: '#ede9fe', stroke: '#6d28d9' },
  { variant: 'document', label: 'Document', category: 'Flowchart', defaultText: 'Spec Doc', width: 156, height: 108, fill: '#fef1d6', stroke: '#c97a16' },
  { variant: 'triangle', label: 'Triangle / Delta', category: 'Shapes', defaultText: 'Signal', width: 140, height: 120, fill: '#ffedd5', stroke: '#ea580c' },
  { variant: 'star', label: 'Highlight Star', category: 'Shapes', defaultText: 'Key Goal', width: 136, height: 132, fill: '#fef3c7', stroke: '#c97a16' },
  { variant: 'callout', label: 'Speech Callout', category: 'Shapes', defaultText: 'Note here...', width: 188, height: 104, fill: '#fce7f3', stroke: '#be185d' },
  { variant: 'browser', label: 'Browser Frame', category: 'UI Device', defaultText: 'Web App UI', width: 260, height: 176, fill: '#ffffff', stroke: '#14171a' },
  { variant: 'phone', label: 'Mobile Frame', category: 'UI Device', defaultText: 'Mobile App', width: 148, height: 244, fill: '#ffffff', stroke: '#14171a' },
];

export function getSpecializedShapeSVGPath(
  variant: ShapeVariant,
  x: number,
  y: number,
  w: number,
  h: number
): { mainPath: string; detailPaths: string[] } {
  const rx = x + w;
  const by = y + h;
  const cx = x + w / 2;
  const cy = y + h / 2;

  switch (variant) {
    case 'cylinder': {
      const capH = Math.min(22, Math.max(10, h * 0.16));
      const mainPath = `M ${x} ${y + capH} A ${w / 2} ${capH} 0 1 1 ${rx} ${y + capH} L ${rx} ${by - capH} A ${w / 2} ${capH} 0 1 1 ${x} ${by - capH} Z`;
      const topRim = `M ${x} ${y + capH} A ${w / 2} ${capH} 0 0 0 ${rx} ${y + capH}`;
      return { mainPath, detailPaths: [topRim] };
    }
    case 'cloud': {
      const mainPath = [
        `M ${x + w * 0.25} ${by - h * 0.16}`,
        `C ${x + w * 0.04} ${by - h * 0.16} ${x + w * 0.02} ${y + h * 0.48} ${x + w * 0.18} ${y + h * 0.42}`,
        `C ${x + w * 0.16} ${y + h * 0.14} ${x + w * 0.44} ${y + h * 0.06} ${x + w * 0.56} ${y + h * 0.24}`,
        `C ${x + w * 0.68} ${y + h * 0.1} ${x + w * 0.94} ${y + h * 0.22} ${x + w * 0.88} ${y + h * 0.46}`,
        `C ${x + w * 1.02} ${y + h * 0.56} ${x + w * 0.96} ${by - h * 0.16} ${x + w * 0.76} ${by - h * 0.16}`,
        `Z`,
      ].join(' ');
      return { mainPath, detailPaths: [] };
    }
    case 'parallelogram': {
      const skew = Math.min(w * 0.22, 34);
      const mainPath = `M ${x + skew} ${y} L ${rx} ${y} L ${rx - skew} ${by} L ${x} ${by} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'hexagon': {
      const inset = Math.min(w * 0.22, 34);
      const mainPath = `M ${x + inset} ${y} L ${rx - inset} ${y} L ${rx} ${cy} L ${rx - inset} ${by} L ${x + inset} ${by} L ${x} ${cy} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'triangle': {
      const mainPath = `M ${cx} ${y} L ${rx} ${by} L ${x} ${by} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'star': {
      const pts: string[] = [];
      const outerRx = w / 2;
      const outerRy = h / 2;
      const innerRx = outerRx * 0.42;
      const innerRy = outerRy * 0.42;
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const radX = i % 2 === 0 ? outerRx : innerRx;
        const radY = i % 2 === 0 ? outerRy : innerRy;
        const px = cx + Math.cos(angle) * radX;
        const py = cy + Math.sin(angle) * radY;
        pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
      }
      return { mainPath: `${pts.join(' ')} Z`, detailPaths: [] };
    }
    case 'callout': {
      const tailH = Math.min(22, h * 0.22);
      const boxB = by - tailH;
      const r = 10;
      const mainPath = [
        `M ${x + r} ${y}`,
        `L ${rx - r} ${y} Q ${rx} ${y} ${rx} ${y + r}`,
        `L ${rx} ${boxB - r} Q ${rx} ${boxB} ${rx - r} ${boxB}`,
        `L ${x + w * 0.36} ${boxB}`,
        `L ${x + w * 0.2} ${by}`,
        `L ${x + w * 0.24} ${boxB}`,
        `L ${x + r} ${boxB} Q ${x} ${boxB} ${x} ${boxB - r}`,
        `L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`,
      ].join(' ');
      return { mainPath, detailPaths: [] };
    }
    case 'document': {
      const waveH = Math.min(18, h * 0.18);
      const mainPath = [
        `M ${x} ${y}`,
        `L ${rx} ${y}`,
        `L ${rx} ${by - waveH}`,
        `Q ${x + w * 0.75} ${by - waveH * 2.1} ${cx} ${by - waveH * 0.9}`,
        `Q ${x + w * 0.25} ${by + waveH * 0.4} ${x} ${by - waveH}`,
        `Z`,
      ].join(' ');
      return { mainPath, detailPaths: [] };
    }
    case 'actor': {
      const headR = Math.min(w * 0.22, h * 0.14);
      const headCy = y + headR + 6;
      const neckY = headCy + headR;
      const torsoEnd = y + h * 0.58;
      const armY = neckY + h * 0.12;
      const legEnd = by - 22;
      const head = `M ${cx - headR} ${headCy} A ${headR} ${headR} 0 1 0 ${cx + headR} ${headCy} A ${headR} ${headR} 0 1 0 ${cx - headR} ${headCy} Z`;
      const body = `M ${cx} ${neckY} L ${cx} ${torsoEnd} M ${cx - w * 0.28} ${armY} L ${cx + w * 0.28} ${armY} M ${cx} ${torsoEnd} L ${cx - w * 0.24} ${legEnd} M ${cx} ${torsoEnd} L ${cx + w * 0.24} ${legEnd}`;
      return { mainPath: head, detailPaths: [body] };
    }
    case 'browser': {
      const r = 10;
      const barH = Math.min(30, h * 0.2);
      const mainPath = `M ${x + r} ${y} L ${rx - r} ${y} Q ${rx} ${y} ${rx} ${y + r} L ${rx} ${by - r} Q ${rx} ${by} ${rx - r} ${by} L ${x + r} ${by} Q ${x} ${by} ${x} ${by - r} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
      const topBar = `M ${x} ${y + barH} L ${rx} ${y + barH}`;
      const dot1 = `M ${x + 14} ${y + barH / 2} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`;
      const dot2 = `M ${x + 26} ${y + barH / 2} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`;
      const dot3 = `M ${x + 38} ${y + barH / 2} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`;
      return { mainPath, detailPaths: [topBar, dot1, dot2, dot3] };
    }
    case 'phone': {
      const r = 18;
      const mainPath = `M ${x + r} ${y} L ${rx - r} ${y} Q ${rx} ${y} ${rx} ${y + r} L ${rx} ${by - r} Q ${rx} ${by} ${rx - r} ${by} L ${x + r} ${by} Q ${x} ${by} ${x} ${by - r} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
      const notch = `M ${cx - 18} ${y + 10} L ${cx + 18} ${y + 10}`;
      const homeBar = `M ${cx - 20} ${by - 10} L ${cx + 20} ${by - 10}`;
      return { mainPath, detailPaths: [notch, homeBar] };
    }
    case 'wire-image': {
      const r = 8;
      const mainPath = `M ${x + r} ${y} L ${rx - r} ${y} Q ${rx} ${y} ${rx} ${y + r} L ${rx} ${by - r} Q ${rx} ${by} ${rx - r} ${by} L ${x + r} ${by} Q ${x} ${by} ${x} ${by - r} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
      const diag1 = `M ${x + 6} ${y + 6} L ${rx - 6} ${by - 6}`;
      const diag2 = `M ${rx - 6} ${y + 6} L ${x + 6} ${by - 6}`;
      return { mainPath, detailPaths: [diag1, diag2] };
    }
    case 'sla-pill': {
      const r = Math.min(w / 2, h / 2);
      const mainPath = `M ${x + r} ${y} L ${rx - r} ${y} A ${r} ${r} 0 0 1 ${rx - r} ${by} L ${x + r} ${by} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'pentagon': {
      const mainPath = `M ${cx} ${y} L ${rx} ${y + h * 0.38} L ${x + w * 0.8} ${by} L ${x + w * 0.2} ${by} L ${x} ${y + h * 0.38} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'octagon': {
      const c = Math.min(w, h) * 0.28;
      const mainPath = `M ${x + c} ${y} L ${rx - c} ${y} L ${rx} ${y + c} L ${rx} ${by - c} L ${rx - c} ${by} L ${x + c} ${by} L ${x} ${by - c} L ${x} ${y + c} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'chevron': {
      const tip = Math.min(w * 0.22, 32);
      const mainPath = `M ${x} ${y} L ${rx - tip} ${y} L ${rx} ${cy} L ${rx - tip} ${by} L ${x} ${by} L ${x + tip} ${cy} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'plus-cross': {
      const tX = w * 0.32;
      const tY = h * 0.32;
      const mainPath = `M ${x + tX} ${y} L ${rx - tX} ${y} L ${rx - tX} ${y + tY} L ${rx} ${y + tY} L ${rx} ${by - tY} L ${rx - tX} ${by - tY} L ${rx - tX} ${by} L ${x + tX} ${by} L ${x + tX} ${by - tY} L ${x} ${by - tY} L ${x} ${y + tY} L ${x + tX} ${y + tY} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'speech-bubble': {
      const tailH = Math.min(20, h * 0.22);
      const boxB = by - tailH;
      const r = 12;
      const mainPath = `M ${x + r} ${y} L ${rx - r} ${y} Q ${rx} ${y} ${rx} ${y + r} L ${rx} ${boxB - r} Q ${rx} ${boxB} ${rx - r} ${boxB} L ${x + w * 0.4} ${boxB} L ${x + w * 0.24} ${by} L ${x + w * 0.28} ${boxB} L ${x + r} ${boxB} Q ${x} ${boxB} ${x} ${boxB - r} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'callout-arrow': {
      const headW = Math.min(w * 0.28, 42);
      const neckY = h * 0.22;
      const mainPath = `M ${x} ${y + neckY} L ${rx - headW} ${y + neckY} L ${rx - headW} ${y} L ${rx} ${cy} L ${rx - headW} ${by} L ${rx - headW} ${by - neckY} L ${x} ${by - neckY} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'folder': {
      const tabH = Math.min(18, h * 0.18);
      const tabW = Math.min(w * 0.42, 74);
      const mainPath = `M ${x} ${y + 6} Q ${x} ${y} ${x + 6} ${y} L ${x + tabW} ${y} L ${x + tabW + 10} ${y + tabH} L ${rx - 6} ${y + tabH} Q ${rx} ${y + tabH} ${rx} ${y + tabH + 6} L ${rx} ${by - 6} Q ${rx} ${by} ${rx - 6} ${by} L ${x + 6} ${by} Q ${x} ${by} ${x} ${by - 6} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'multi-document': {
      const waveH = Math.min(14, h * 0.14);
      const off = 8;
      const mainPath = `M ${x} ${y + off} L ${rx - off} ${y + off} L ${rx - off} ${by - waveH} Q ${x + w * 0.68} ${by - waveH * 2} ${x + (w - off) * 0.5} ${by - waveH * 0.85} Q ${x + w * 0.22} ${by + waveH * 0.35} ${x} ${by - waveH} Z`;
      const backStack = `M ${x + off} ${y + off} L ${x + off} ${y} L ${rx} ${y} L ${rx} ${by - waveH - off} L ${rx - off} ${by - waveH - off}`;
      return { mainPath, detailPaths: [backStack] };
    }
    case 'predefined-process': {
      const inset = Math.min(w * 0.12, 18);
      const mainPath = `M ${x} ${y} L ${rx} ${y} L ${rx} ${by} L ${x} ${by} Z`;
      const lBar = `M ${x + inset} ${y} L ${x + inset} ${by}`;
      const rBar = `M ${rx - inset} ${y} L ${rx - inset} ${by}`;
      return { mainPath, detailPaths: [lBar, rBar] };
    }
    case 'shield': {
      const mainPath = `M ${cx} ${y} L ${rx - 6} ${y + h * 0.16} L ${rx - 10} ${y + h * 0.56} Q ${rx - 14} ${by - h * 0.12} ${cx} ${by} Q ${x + 14} ${by - h * 0.12} ${x + 10} ${y + h * 0.56} L ${x + 6} ${y + h * 0.16} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'trapezoid': {
      const inset = Math.min(w * 0.16, 26);
      const mainPath = `M ${x} ${y} L ${rx} ${y} L ${rx - inset} ${by} L ${x + inset} ${by} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'manual-input': {
      const drop = Math.min(h * 0.26, 24);
      const mainPath = `M ${x} ${y + drop} L ${rx} ${y} L ${rx} ${by} L ${x} ${by} Z`;
      return { mainPath, detailPaths: [] };
    }
    case 'internal-storage': {
      const band = Math.min(20, w * 0.16, h * 0.22);
      const mainPath = `M ${x} ${y} L ${rx} ${y} L ${rx} ${by} L ${x} ${by} Z`;
      const vLine = `M ${x + band} ${y} L ${x + band} ${by}`;
      const hLine = `M ${x} ${y + band} L ${rx} ${y + band}`;
      return { mainPath, detailPaths: [vLine, hLine] };
    }
    case 'summing-junction': {
      const radX = w / 2;
      const radY = h / 2;
      const mainPath = `M ${cx - radX} ${cy} A ${radX} ${radY} 0 1 0 ${cx + radX} ${cy} A ${radX} ${radY} 0 1 0 ${cx - radX} ${cy} Z`;
      const d1 = `M ${cx - radX * 0.7} ${cy - radY * 0.7} L ${cx + radX * 0.7} ${cy + radY * 0.7}`;
      const d2 = `M ${cx + radX * 0.7} ${cy - radY * 0.7} L ${cx - radX * 0.7} ${cy + radY * 0.7}`;
      return { mainPath, detailPaths: [d1, d2] };
    }
    case 'wire-input':
    case 'wire-button':
    case 'tape':
    case 'checklist-card':
    case 'matrix-2x2':
    case 'swimlane':
    case 'vpc-boundary':
    case 'erd-table':
    default: {
      const r = variant === 'tape' ? 2 : 10;
      const mainPath = `M ${x + r} ${y} L ${rx - r} ${y} Q ${rx} ${y} ${rx} ${y + r} L ${rx} ${by - r} Q ${rx} ${by} ${rx - r} ${by} L ${x + r} ${by} Q ${x} ${by} ${x} ${by - r} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
      return { mainPath, detailPaths: [] };
    }
  }
}

// =============================================================================
// 4. VELOCITY-SENSITIVE CALLIGRAPHIC INK, STROKE ERASER & SMART SHAPE RECOGNITION
// =============================================================================

export function computeCalligraphicOutline(
  points: Point[],
  baseWidth: number,
  pressures?: number[]
): Point[] {
  if (points.length < 2) return [];

  // Smooth points with 1-pass midpoint averaging for silky ink
  const smoothed: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    smoothed.push({
      x: (points[i - 1].x + points[i].x * 2 + points[i + 1].x) / 4,
      y: (points[i - 1].y + points[i].y * 2 + points[i + 1].y) / 4,
    });
  }
  smoothed.push(points[points.length - 1]);

  const leftEdge: Point[] = [];
  const rightEdge: Point[] = [];

  for (let i = 0; i < smoothed.length; i++) {
    const prev = smoothed[Math.max(0, i - 1)];
    const curr = smoothed[i];
    const next = smoothed[Math.min(smoothed.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    // Velocity-based taper: faster segments slightly thinner, slower/endpoints tapered
    const stepDist = i > 0 ? Math.hypot(curr.x - smoothed[i - 1].x, curr.y - smoothed[i - 1].y) : 4;
    const velocityFactor = Math.max(0.45, Math.min(1.25, 1.15 - stepDist * 0.018));
    const endTaper =
      i === 0 || i === smoothed.length - 1
        ? 0.35
        : i === 1 || i === smoothed.length - 2
        ? 0.72
        : 1;
    const pressure = pressures && pressures[i] !== undefined ? pressures[i] : velocityFactor;
    const halfW = Math.max(0.6, (baseWidth * pressure * endTaper) * 0.72);

    leftEdge.push({ x: curr.x + nx * halfW, y: curr.y + ny * halfW });
    rightEdge.push({ x: curr.x - nx * halfW, y: curr.y - ny * halfW });
  }

  return [...leftEdge, ...rightEdge.reverse()];
}

/**
 * Splits a freedraw element by removing any stroke points within eraserRadius of worldEraserPt.
 * Returns 0 elements if fully erased, 1 if trimmed, or 2+ if split cleanly in the middle.
 */
export function sliceFreedrawElementByEraser(
  el: ExcalidrawElement,
  worldEraserPt: Point,
  eraserRadius = 18
): { changed: boolean; replacements: ExcalidrawElement[] } {
  if (el.type !== 'freedraw' || !el.points || el.points.length < 2) {
    return { changed: false, replacements: [el] };
  }

  const segments: Point[][] = [];
  let current: Point[] = [];
  let anyRemoved = false;

  for (const pt of el.points) {
    const wx = el.x + pt.x;
    const wy = el.y + pt.y;
    if (Math.hypot(wx - worldEraserPt.x, wy - worldEraserPt.y) <= eraserRadius) {
      anyRemoved = true;
      if (current.length >= 2) {
        segments.push(current);
      }
      current = [];
    } else {
      current.push(pt);
    }
  }
  if (current.length >= 2) {
    segments.push(current);
  }

  if (!anyRemoved) {
    return { changed: false, replacements: [el] };
  }

  const replacements = segments.map((seg, idx) => {
    const xs = seg.map((p) => el.x + p.x);
    const ys = seg.map((p) => el.y + p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);
    return createExcalidrawElement({
      ...el,
      id: idx === 0 ? el.id : `${el.id}_slice_${Date.now()}_${idx}`,
      x: minX,
      y: minY,
      width: Math.max(4, maxX - minX),
      height: Math.max(4, maxY - minY),
      points: seg.map((p) => ({ x: el.x + p.x - minX, y: el.y + p.y - minY })),
      version: el.version + 1,
    });
  });

  return { changed: true, replacements };
}

export interface RecognizedShapeResult {
  kind: 'ellipse' | 'rectangle' | 'diamond' | 'triangle' | 'arrow';
  label: string;
  confidence: number;
  element: ExcalidrawElement;
}

/**
 * Offline geometric stroke classifier: recognizes rough circles, rectangles,
 * triangles, diamonds, and straight arrows directly from freedraw points.
 */
export function recognizeHandDrawnShape(el: ExcalidrawElement): RecognizedShapeResult | null {
  if (el.type !== 'freedraw' || el.isHighlighter || !el.points || el.points.length < 6) {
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
  if (diag < 36) return null;

  let pathLen = 0;
  for (let i = 1; i < worldPts.length; i++) {
    pathLen += Math.hypot(worldPts[i].x - worldPts[i - 1].x, worldPts[i].y - worldPts[i - 1].y);
  }
  const startEndDist = Math.hypot(
    worldPts[worldPts.length - 1].x - worldPts[0].x,
    worldPts[worldPts.length - 1].y - worldPts[0].y
  );

  // Straight line / arrow detection: open stroke whose path length is close to chord length
  if (startEndDist > diag * 0.72 && pathLen / Math.max(1, startEndDist) < 1.22) {
    const start = worldPts[0];
    const end = worldPts[worldPts.length - 1];
    return {
      kind: 'arrow',
      label: 'Arrow',
      confidence: 0.9,
      element: createExcalidrawElement({
        type: 'arrow',
        x: Math.round(start.x),
        y: Math.round(start.y),
        width: Math.round(end.x - start.x),
        height: Math.round(end.y - start.y),
        points: [
          { x: 0, y: 0 },
          { x: Math.round(end.x - start.x), y: Math.round(end.y - start.y) },
        ],
        strokeColor: el.strokeColor,
        backgroundColor: 'transparent',
        strokeWidth: el.strokeWidth,
        roughness: el.roughness,
        endArrowhead: 'arrow',
      }),
    };
  }

  // Closed loop shapes require start and end to be fairly close
  if (startEndDist > diag * 0.42 || w < 24 || h < 24) {
    return null;
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = w / 2;
  const ry = h / 2;

  // Test ellipse fit (normalized radial distance to unit circle)
  let ellipseErrSum = 0;
  // Test rectangle fit (minimum distance to one of the 4 bounding box sides)
  let rectErrSum = 0;
  // Test diamond fit (|dx|/rx + |dy|/ry ≈ 1)
  let diamondErrSum = 0;

  for (const pt of worldPts) {
    const nx = (pt.x - cx) / rx;
    const ny = (pt.y - cy) / ry;
    ellipseErrSum += Math.abs(Math.hypot(nx, ny) - 1);
    const dRect = Math.min(Math.abs(Math.abs(nx) - 1), Math.abs(Math.abs(ny) - 1));
    rectErrSum += dRect;
    diamondErrSum += Math.abs(Math.abs(nx) + Math.abs(ny) - 1);
  }

  const ellipseErr = ellipseErrSum / worldPts.length;
  const rectErr = rectErrSum / worldPts.length;
  const diamondErr = diamondErrSum / worldPts.length;

  // Triangle check: points near top-center apex and bottom corners
  const topWidthPts = worldPts.filter((p) => p.y < minY + h * 0.28);
  const botWidthPts = worldPts.filter((p) => p.y > maxY - h * 0.28);
  const topSpan =
    topWidthPts.length > 0
      ? Math.max(...topWidthPts.map((p) => p.x)) - Math.min(...topWidthPts.map((p) => p.x))
      : w;
  const botSpan =
    botWidthPts.length > 0
      ? Math.max(...botWidthPts.map((p) => p.x)) - Math.min(...botWidthPts.map((p) => p.x))
      : w;

  if (topSpan < w * 0.42 && botSpan > w * 0.65 && rectErr > 0.14) {
    return {
      kind: 'triangle',
      label: 'Triangle',
      confidence: 0.84,
      element: createExcalidrawElement({
        type: 'rectangle',
        shapeVariant: 'triangle',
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

  const bestErr = Math.min(ellipseErr, rectErr, diamondErr);
  if (bestErr > 0.24) return null;

  if (ellipseErr <= rectErr && ellipseErr <= diamondErr) {
    return {
      kind: 'ellipse',
      label: 'Ellipse',
      confidence: Number((1 - ellipseErr).toFixed(2)),
      element: createExcalidrawElement({
        type: 'ellipse',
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

  if (diamondErr < rectErr) {
    return {
      kind: 'diamond',
      label: 'Diamond',
      confidence: Number((1 - diamondErr).toFixed(2)),
      element: createExcalidrawElement({
        type: 'diamond',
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

  return {
    kind: 'rectangle',
    label: 'Rectangle',
    confidence: Number((1 - rectErr).toFixed(2)),
    element: createExcalidrawElement({
      type: 'rectangle',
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

// =============================================================================
// 5. KEYBOARD-FIRST MINDMAP BRANCHING (Tab = Child, Enter = Sibling)
// =============================================================================

export function spawnMindmapBranch(
  elements: ExcalidrawElement[],
  anchor: ExcalidrawElement,
  relation: 'child' | 'sibling',
  options?: {
    workspaceMode?: 'sketch' | 'workshop' | 'pro';
    theme?: 'light' | 'dark';
  }
): { node: ExcalidrawElement; arrow: ExcalidrawElement } {
  const parent =
    relation === 'sibling' && anchor.mindmapParentId
      ? elements.find((e) => !e.isDeleted && e.id === anchor.mindmapParentId) || anchor
      : anchor;

  const existingChildren = elements.filter(
    (e) => !e.isDeleted && e.mindmapParentId === parent.id
  );
  const pb = getNormalizedBounds(parent);
  const w = Math.max(146, Math.min(220, pb.width || 168));
  const h = Math.max(58, Math.min(92, pb.height || 68));
  const childIdx = existingChildren.length;

  const isSketch = options?.workspaceMode === 'sketch';
  const isDark = options?.theme === 'dark';

  const branchColors = isSketch
    ? isDark
      ? [
          { stroke: '#F07157', bg: '#2B211E', text: '#F5F2EB' },
          { stroke: '#E5A952', bg: '#29241B', text: '#F5F2EB' },
          { stroke: '#7DB59A', bg: '#1D2621', text: '#F5F2EB' },
          { stroke: '#B8A2E8', bg: '#24202B', text: '#F5F2EB' },
          { stroke: '#D8CFC2', bg: '#242220', text: '#F5F2EB' },
        ]
      : [
          { stroke: '#D94E34', bg: '#FDF0EC', text: '#1F2937' },
          { stroke: '#B45309', bg: '#FEF5E7', text: '#1F2937' },
          { stroke: '#3F6E58', bg: '#EEF6F1', text: '#1F2937' },
          { stroke: '#5B4B8A', bg: '#F4F1FA', text: '#1F2937' },
          { stroke: '#1F2937', bg: '#F5EFE6', text: '#1F2937' },
        ]
    : [
        { stroke: '#254edb', bg: '#dbe7ff', text: '#0f172a' },
        { stroke: '#168052', bg: '#d7f4e6', text: '#0f172a' },
        { stroke: '#6d28d9', bg: '#ede9fe', text: '#0f172a' },
        { stroke: '#c97a16', bg: '#fef1d6', text: '#0f172a' },
        { stroke: '#be185d', bg: '#fce7f3', text: '#0f172a' },
      ];
  const palette = branchColors[childIdx % branchColors.length];

  const offsetY =
    childIdx === 0
      ? 0
      : (childIdx % 2 === 1 ? 1 : -1) * Math.ceil(childIdx / 2) * (h + 26);

  const nx = Math.round(pb.maxX + 116);
  const ny = Math.round(pb.centerY - h / 2 + offsetY);

  const node = createExcalidrawElement({
    type: 'rectangle',
    x: nx,
    y: ny,
    width: Math.round(w),
    height: Math.round(h),
    strokeColor: palette.stroke,
    backgroundColor: palette.bg,
    textColor: palette.text,
    fillStyle: isSketch ? 'solid' : 'solid',
    strokeWidth: isSketch ? 1.85 : 2,
    roughness: isSketch ? (parent.roughness ?? 1) : (parent.roughness ?? 1),
    roundness: true,
    borderRadius: isSketch ? 18 : 16,
    fontFamily: isSketch ? (parent.fontFamily ?? 4) : parent.fontFamily,
    fontSize: isSketch ? 15 : 14,
    text: relation === 'child' ? `Idea ${childIdx + 1}` : `Related ${childIdx + 1}`,
    mindmapParentId: parent.id,
  });

  const sx = Math.round(pb.maxX + 4);
  const sy = Math.round(pb.centerY);
  const ex = Math.round(nx - 4);
  const ey = Math.round(ny + h / 2);

  const arrow = createExcalidrawElement({
    type: 'arrow',
    x: sx,
    y: sy,
    width: ex - sx,
    height: ey - sy,
    points: [
      { x: 0, y: 0 },
      { x: ex - sx, y: ey - sy },
    ],
    strokeColor: palette.stroke,
    backgroundColor: 'transparent',
    strokeWidth: isSketch ? 1.85 : 2,
    roughness: isSketch ? (parent.roughness ?? 1) : (parent.roughness ?? 1),
    arrowRouting: 'curved',
    endArrowhead: isSketch ? 'arrow' : 'arrow',
    startBinding: { elementId: parent.id, focus: 0, gap: 4, port: 'right' },
    endBinding: { elementId: node.id, focus: 0, gap: 4, port: 'left' },
  });

  return { node, arrow };
}

// =============================================================================
// 6. RICH STICKY NOTES (Checklists + **Bold** + *Italic* + Bullets)
// =============================================================================

export interface RichStickyLine {
  lineIndex: number;
  kind: 'checkbox' | 'bullet' | 'text';
  checked?: boolean;
  bold: boolean;
  italic: boolean;
  displayText: string;
}

export function parseRichStickyLines(rawText: string): RichStickyLine[] {
  return rawText.split('\n').map((raw, lineIndex) => {
    let text = raw;
    let kind: RichStickyLine['kind'] = 'text';
    let checked: boolean | undefined;

    const cbMatch = text.match(/^\s*\[(x|X| )\]\s*(.*)$/);
    if (cbMatch) {
      kind = 'checkbox';
      checked = cbMatch[1].toLowerCase() === 'x';
      text = cbMatch[2];
    } else if (/^\s*[-•*]\s+/.test(text)) {
      kind = 'bullet';
      text = text.replace(/^\s*[-•*]\s+/, '');
    }

    const bold = /\*\*(.+?)\*\*/.test(text);
    const italic = /(^|[^*])\*([^*]+)\*(?!\*)/.test(text);
    const displayText = text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');

    return { lineIndex, kind, checked, bold, italic, displayText };
  });
}

export function toggleStickyChecklistLine(rawText: string, lineIndex: number): string {
  const lines = rawText.split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return rawText;
  const line = lines[lineIndex];
  if (/^\s*\[\s\]\s*/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*)\[\s\]/, '$1[x]');
  } else if (/^\s*\[[xX]\]\s*/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*)\[[xX]\]/, '$1[ ]');
  }
  return lines.join('\n');
}

// =============================================================================
// 7. NATIVE EDITABLE TABLES ON CANVAS
// =============================================================================

export function createTableElement(
  x: number,
  y: number,
  rows = 3,
  cols = 3
): ExcalidrawElement {
  const data: string[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: string[] = [];
    for (let c = 0; c < cols; c++) {
      row.push(r === 0 ? `Header ${c + 1}` : `Cell ${r}.${c + 1}`);
    }
    data.push(row);
  }
  return createExcalidrawElement({
    type: 'table',
    x: Math.round(x),
    y: Math.round(y),
    width: cols * 136,
    height: rows * 44,
    strokeColor: '#14171a',
    backgroundColor: '#ffffff',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    roundness: true,
    borderRadius: 10,
    fontSize: 13,
    fontFamily: 2,
    tableData: { rows: data, headerRow: true },
  });
}

export function hitTestTableCell(
  el: ExcalidrawElement,
  worldPoint: Point
): { row: number; col: number; rect: { x: number; y: number; width: number; height: number } } | null {
  if (el.type !== 'table' || !el.tableData || el.tableData.rows.length === 0) return null;
  const b = getNormalizedBounds(el);
  if (
    worldPoint.x < b.minX ||
    worldPoint.x > b.maxX ||
    worldPoint.y < b.minY ||
    worldPoint.y > b.maxY
  ) {
    return null;
  }
  const rowCount = el.tableData.rows.length;
  const colCount = Math.max(1, el.tableData.rows[0].length);
  const customWidths = el.tableData.colWidths && el.tableData.colWidths.length === colCount
    ? (() => {
        const sum = el.tableData.colWidths.reduce((a, c) => a + c, 0) || b.width;
        return el.tableData.colWidths.map((w) => (w / sum) * b.width);
      })()
    : Array.from({ length: colCount }, () => b.width / colCount);
  const cellH = b.height / rowCount;
  const row = Math.min(rowCount - 1, Math.max(0, Math.floor((worldPoint.y - b.minY) / cellH)));
  const relX = worldPoint.x - b.minX;
  let accX = 0;
  let col = colCount - 1;
  let cellX = b.minX;
  let cellW = customWidths[col] || b.width / colCount;
  for (let c = 0; c < colCount; c++) {
    const cw = customWidths[c];
    if (relX <= accX + cw || c === colCount - 1) {
      col = c;
      cellX = b.minX + accX;
      cellW = cw;
      break;
    }
    accX += cw;
  }
  return {
    row,
    col,
    rect: {
      x: cellX,
      y: b.minY + row * cellH,
      width: cellW,
      height: cellH,
    },
  };
}

export function mutateTableData(
  tableData: TableData,
  action:
    | { kind: 'setCell'; row: number; col: number; value: string }
    | { kind: 'addRow' }
    | { kind: 'removeRow' }
    | { kind: 'addCol' }
    | { kind: 'removeCol' }
): TableData {
  const rows = tableData.rows.map((r) => [...r]);
  const colCount = rows[0]?.length || 1;
  if (action.kind === 'setCell') {
    if (rows[action.row] && action.col < rows[action.row].length) {
      rows[action.row][action.col] = action.value;
    }
  } else if (action.kind === 'addRow') {
    rows.push(Array.from({ length: colCount }, (_, i) => `Cell ${rows.length}.${i + 1}`));
  } else if (action.kind === 'removeRow' && rows.length > 2) {
    rows.pop();
  } else if (action.kind === 'addCol') {
    rows.forEach((r, idx) => r.push(idx === 0 ? `Header ${r.length + 1}` : `Cell ${idx}.${r.length + 1}`));
  } else if (action.kind === 'removeCol' && colCount > 2) {
    rows.forEach((r) => r.pop());
  }
  return { ...tableData, rows };
}

// =============================================================================
// 8. FLIP H/V, ALT-HOVER DISTANCE REDLINES, FIND & REPLACE, AUTO-FIT TEXT
// =============================================================================

export function flipElements(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  axis: 'horizontal' | 'vertical'
): ExcalidrawElement[] {
  if (selectedIds.length === 0) return elements;
  const idSet = new Set(selectedIds);
  const targets = elements.filter((e) => !e.isDeleted && !e.locked && idSet.has(e.id));
  if (targets.length === 0) return elements;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const t of targets) {
    const b = getNormalizedBounds(t);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  const groupCx = (minX + maxX) / 2;
  const groupCy = (minY + maxY) / 2;

  const flipped = elements.map((el) => {
    if (!idSet.has(el.id) || el.locked || el.isDeleted) return el;
    const b = getNormalizedBounds(el);
    const nextX = axis === 'horizontal' ? groupCx * 2 - b.maxX : b.minX;
    const nextY = axis === 'vertical' ? groupCy * 2 - b.maxY : b.minY;

    let nextPoints = el.points;
    if (el.points && el.points.length > 0) {
      if (axis === 'horizontal') {
        nextPoints = el.points.map((p) => ({ x: b.width - (el.x + p.x - b.minX), y: p.y }));
      } else {
        nextPoints = el.points.map((p) => ({ x: p.x, y: b.height - (el.y + p.y - b.minY) }));
      }
    }

    return {
      ...el,
      x: Math.round(nextX),
      y: Math.round(nextY),
      width: b.width,
      height: b.height,
      angle: el.angle ? -el.angle : 0,
      points: nextPoints,
      version: el.version + 1,
    };
  });

  return recomputeBoundArrows(flipped, idSet);
}

export interface DistanceRedline {
  from: Point;
  to: Point;
  distancePx: number;
  orientation: 'horizontal' | 'vertical';
}

export function computeDistanceRedlines(
  selected: ExcalidrawElement,
  target: ExcalidrawElement
): DistanceRedline[] {
  const a = getNormalizedBounds(selected);
  const b = getNormalizedBounds(target);
  const lines: DistanceRedline[] = [];

  // Horizontal gap
  if (a.maxX < b.minX) {
    const midY = Math.max(Math.min(a.centerY, b.maxY), b.minY);
    lines.push({
      from: { x: a.maxX, y: midY },
      to: { x: b.minX, y: midY },
      distancePx: Math.round(b.minX - a.maxX),
      orientation: 'horizontal',
    });
  } else if (b.maxX < a.minX) {
    const midY = Math.max(Math.min(a.centerY, b.maxY), b.minY);
    lines.push({
      from: { x: b.maxX, y: midY },
      to: { x: a.minX, y: midY },
      distancePx: Math.round(a.minX - b.maxX),
      orientation: 'horizontal',
    });
  }

  // Vertical gap
  if (a.maxY < b.minY) {
    const midX = Math.max(Math.min(a.centerX, b.maxX), b.minX);
    lines.push({
      from: { x: midX, y: a.maxY },
      to: { x: midX, y: b.minY },
      distancePx: Math.round(b.minY - a.maxY),
      orientation: 'vertical',
    });
  } else if (b.maxY < a.minY) {
    const midX = Math.max(Math.min(a.centerX, b.maxX), b.minX);
    lines.push({
      from: { x: midX, y: b.maxY },
      to: { x: midX, y: a.minY },
      distancePx: Math.round(a.minY - b.maxY),
      orientation: 'vertical',
    });
  }

  // Overlap / center offset fallback if intersecting
  if (lines.length === 0) {
    lines.push({
      from: { x: a.minX, y: a.minY },
      to: { x: b.minX, y: a.minY },
      distancePx: Math.round(Math.abs(b.minX - a.minX)),
      orientation: 'horizontal',
    });
    lines.push({
      from: { x: a.minX, y: a.minY },
      to: { x: a.minX, y: b.minY },
      distancePx: Math.round(Math.abs(b.minY - a.minY)),
      orientation: 'vertical',
    });
  }

  return lines.filter((l) => l.distancePx > 0);
}

export interface FindMatchItem {
  elementId: string;
  snippet: string;
  field: 'text' | 'frameName' | 'table';
}

export function findMatchingElements(
  elements: ExcalidrawElement[],
  query: string
): FindMatchItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches: FindMatchItem[] = [];
  for (const el of elements) {
    if (el.isDeleted) continue;
    if (el.text && el.text.toLowerCase().includes(q)) {
      matches.push({ elementId: el.id, snippet: el.text.slice(0, 64), field: 'text' });
    } else if (el.frameName && el.frameName.toLowerCase().includes(q)) {
      matches.push({ elementId: el.id, snippet: el.frameName.slice(0, 64), field: 'frameName' });
    } else if (el.tableData) {
      const joined = el.tableData.rows.flat().join(' · ');
      if (joined.toLowerCase().includes(q)) {
        matches.push({ elementId: el.id, snippet: joined.slice(0, 64), field: 'table' });
      }
    }
  }
  return matches;
}

export function replaceTextInElements(
  elements: ExcalidrawElement[],
  findText: string,
  replaceText: string,
  onlyElementId?: string
): { elements: ExcalidrawElement[]; replacedCount: number } {
  const q = findText.trim();
  if (!q) return { elements, replacedCount: 0 };
  const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  let replacedCount = 0;

  const updated = elements.map((el) => {
    if (el.isDeleted || el.locked) return el;
    if (onlyElementId && el.id !== onlyElementId) return el;

    let changed = false;
    let nextText = el.text;
    let nextFrameName = el.frameName;
    let nextTable = el.tableData;

    if (nextText && regex.test(nextText)) {
      regex.lastIndex = 0;
      nextText = nextText.replace(regex, replaceText);
      changed = true;
    }
    if (nextFrameName && regex.test(nextFrameName)) {
      regex.lastIndex = 0;
      nextFrameName = nextFrameName.replace(regex, replaceText);
      changed = true;
    }
    if (nextTable) {
      let tableChanged = false;
      const newRows = nextTable.rows.map((row) =>
        row.map((cell) => {
          regex.lastIndex = 0;
          if (regex.test(cell)) {
            tableChanged = true;
            regex.lastIndex = 0;
            return cell.replace(regex, replaceText);
          }
          return cell;
        })
      );
      if (tableChanged) {
        nextTable = { ...nextTable, rows: newRows };
        changed = true;
      }
    }

    if (!changed) return el;
    replacedCount++;
    return {
      ...el,
      text: nextText,
      frameName: nextFrameName,
      tableData: nextTable,
      version: el.version + 1,
    };
  });

  return { elements: updated, replacedCount };
}

export function computeAutoFitTextHeight(
  text: string,
  containerWidth: number,
  fontSize: number,
  currentHeight: number
): number {
  const usableWidth = Math.max(40, containerWidth - 28);
  const avgCharW = Math.max(6, fontSize * 0.56);
  const maxCharsPerLine = Math.max(4, Math.floor(usableWidth / avgCharW));
  let totalLines = 0;
  for (const para of text.split('\n')) {
    totalLines += Math.max(1, Math.ceil(Math.max(1, para.length) / maxCharsPerLine));
  }
  const requiredH = Math.ceil(totalLines * fontSize * 1.38 + 32);
  return Math.max(currentHeight, requiredH);
}

// =============================================================================
// 9. INERTIAL PANNING, EASED CAMERA TRANSITIONS & HISTORY CHECKPOINTS
// =============================================================================

export function stepInertialVelocity(
  vx: number,
  vy: number,
  friction = 0.88,
  stopThreshold = 0.25
): { vx: number; vy: number; done: boolean } {
  const nextVx = vx * friction;
  const nextVy = vy * friction;
  const speed = Math.hypot(nextVx, nextVy);
  if (speed < stopThreshold) {
    return { vx: 0, vy: 0, done: true };
  }
  return { vx: nextVx, vy: nextVy, done: false };
}

export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function interpolateViewport(
  from: { zoom: number; scrollX: number; scrollY: number },
  to: { zoom: number; scrollX: number; scrollY: number },
  progress: number
): { zoom: number; scrollX: number; scrollY: number } {
  const e = easeInOutCubic(progress);
  return {
    zoom: from.zoom + (to.zoom - from.zoom) * e,
    scrollX: from.scrollX + (to.scrollX - from.scrollX) * e,
    scrollY: from.scrollY + (to.scrollY - from.scrollY) * e,
  };
}

export function createHistoryCheckpoint(
  label: string,
  elements: ExcalidrawElement[]
): HistoryCheckpoint {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return {
    id: `chk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    timestamp: `${hh}:${mm}:${ss}`,
    elementCount: elements.filter((e) => !e.isDeleted).length,
    elements: elements.map((e) => ({ ...e })),
  };
}
