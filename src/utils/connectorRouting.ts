import type {
  ExcalidrawElement,
  Point,
  PortSide,
} from '../types/excalidraw.ts';
import { getNormalizedBounds } from './excalidrawEngine.ts';

export interface MagneticPort {
  elementId: string;
  side: PortSide;
  point: Point;
  isInterior?: boolean;
}

export interface ObstacleRect {
  id: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function segmentIntersectsRect(a: Point, b: Point, r: ObstacleRect): boolean {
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

export function polylineIntersectsAny(pts: Point[], rects: ObstacleRect[]): boolean {
  for (let i = 0; i < pts.length - 1; i++) {
    for (const r of rects) {
      if (segmentIntersectsRect(pts[i], pts[i + 1], r)) return true;
    }
  }
  return false;
}

export function polylineLength(pts: Point[]): number {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    len += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  return len;
}

export function simplifyOrthogonalPoints(pts: Point[]): Point[] {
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

export function stubPointForPort(pt: Point, port: PortSide | undefined, stub = 20): Point {
  if (port === 'right') return { x: pt.x + stub, y: pt.y };
  if (port === 'left') return { x: pt.x - stub, y: pt.y };
  if (port === 'top') return { x: pt.x, y: pt.y - stub };
  if (port === 'bottom') return { x: pt.x, y: pt.y + stub };
  return pt;
}

/**
 * Returns candidate connection ports for an element.
 */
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

const NON_BINDABLE_VARIANTS = new Set(['vpc-boundary', 'swimlane', 'figure-container']);

export function isBindableShape(el: ExcalidrawElement): boolean {
  if (
    el.isDeleted ||
    el.type === 'arrow' ||
    el.type === 'line' ||
    el.type === 'freedraw' ||
    el.type === 'frame'
  ) {
    return false;
  }
  if (el.shapeVariant && NON_BINDABLE_VARIANTS.has(el.shapeVariant)) {
    return false;
  }
  return true;
}

/**
 * Enhanced Magnetic Port Finder:
 * 1. Excludes background container boundaries (`vpc-boundary`, `swimlane`, `figure-container`).
 * 2. Interior Check: Prefers smallest-area containing shape and resolves to the port facing target or nearest edge.
 * 3. Perimeter Snap: Never lets `'center'` steal an edge port snap.
 */
export function findNearestMagneticPort(
  worldPoint: Point,
  elements: ExcalidrawElement[],
  excludeIds: Set<string> = new Set(),
  snapRadius = 28,
  preferFacingPoint?: Point | null
): MagneticPort | null {
  let bestInside: MagneticPort | null = null;
  let bestInsideArea = Infinity;
  let bestInsideDist = Infinity;

  let bestPort: MagneticPort | null = null;
  let bestDist = snapRadius;

  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (excludeIds.has(el.id) || !isBindableShape(el)) {
      continue;
    }

    const b = getNormalizedBounds(el);
    const area = Math.max(1, b.width * b.height);
    const isInside =
      worldPoint.x >= b.minX - 4 &&
      worldPoint.x <= b.maxX + 4 &&
      worldPoint.y >= b.minY - 4 &&
      worldPoint.y <= b.maxY + 4;

    const ports = getElementPorts(el).filter((p) => p.side !== 'center');

    if (isInside && area <= bestInsideArea) {
      let chosen: MagneticPort | null = null;
      let chosenDist = Infinity;

      if (preferFacingPoint) {
        const dx = preferFacingPoint.x - b.centerX;
        const dy = preferFacingPoint.y - b.centerY;
        const chosenSide: PortSide =
          Math.abs(dx) > Math.abs(dy)
            ? dx > 0
              ? 'right'
              : 'left'
            : dy > 0
            ? 'bottom'
            : 'top';
        chosen = ports.find((p) => p.side === chosenSide) || ports[0];
        chosenDist = Math.hypot(worldPoint.x - chosen.point.x, worldPoint.y - chosen.point.y);
      } else {
        for (const p of ports) {
          const d = Math.hypot(worldPoint.x - p.point.x, worldPoint.y - p.point.y);
          if (d < chosenDist) {
            chosenDist = d;
            chosen = p;
          }
        }
      }

      if (chosen && (area < bestInsideArea || chosenDist < bestInsideDist)) {
        bestInsideArea = area;
        bestInsideDist = chosenDist;
        bestInside = { ...chosen, isInterior: true };
      }
    }

    // Perimeter proximity check (edge ports only so center never steals edge snaps)
    for (const port of ports) {
      const dist = Math.hypot(worldPoint.x - port.point.x, worldPoint.y - port.point.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestPort = port;
      }
    }
  }

  return bestInside || bestPort;
}

/**
 * Computes a clean orthogonal (90-degree) polyline with clearance around intermediate obstacles.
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
    laneOffset?: number;
  }
): Point[] {
  const margin = options?.margin ?? 18;
  const stub = Math.max(16, margin + 2);
  const sPort = options?.startPort;
  const ePort = options?.endPort;
  const laneOffset = options?.laneOffset ?? 0;

  // Manual bend handle override preserves direct engineer adjustment
  if (options?.manualControl) {
    const isVert = Math.abs(start.y - end.y) > Math.abs(start.x - end.x);
    if (isVert) {
      const elbowY = options.manualControl.y + laneOffset;
      return simplifyOrthogonalPoints([
        start,
        { x: start.x, y: elbowY },
        { x: end.x, y: elbowY },
        end,
      ]);
    } else {
      const elbowX = options.manualControl.x + laneOffset;
      return simplifyOrthogonalPoints([
        start,
        { x: elbowX, y: start.y },
        { x: elbowX, y: end.y },
        end,
      ]);
    }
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

  // Fast-path: directly aligned facing ports with no intermediate obstacles
  const isFacingHoriz =
    (sPort === 'right' && ePort === 'left' && end.x >= start.x + 2 && Math.abs(start.y - end.y) <= 4) ||
    (sPort === 'left' && ePort === 'right' && start.x >= end.x + 2 && Math.abs(start.y - end.y) <= 4);
  const isFacingVert =
    (sPort === 'bottom' && ePort === 'top' && end.y >= start.y + 2 && Math.abs(start.x - end.x) <= 4) ||
    (sPort === 'top' && ePort === 'bottom' && start.y >= end.y + 2 && Math.abs(start.x - end.x) <= 4);

  if ((isFacingHoriz || isFacingVert) && laneOffset === 0) {
    const directLine: Point[] = [start, end];
    if (!polylineIntersectsAny(directLine, obstacleRects)) {
      return directLine;
    }
  }

  // Clamp stub when ports have a tight gap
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
  const midX = (sExit.x + eEntry.x) / 2 + (isStartVert ? laneOffset : 0);
  const midY = (sExit.y + eEntry.y) / 2 + (!isStartVert ? laneOffset : 0);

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

  // Obstacle detour corridors
  const blocking = allCollisionRects.filter((r) => {
    const segMinX = Math.min(sExit.x, eEntry.x) - margin;
    const segMaxX = Math.max(sExit.x, eEntry.x) + margin;
    const segMinY = Math.min(sExit.y, eEntry.y) - margin;
    const segMaxY = Math.max(sExit.y, eEntry.y) + margin;
    return !(r.maxX < segMinX || r.minX > segMaxX || r.maxY < segMinY || r.minY > segMaxY);
  });

  if (blocking.length > 0) {
    const topCorridor = Math.min(...blocking.map((r) => r.minY)) - margin + laneOffset;
    const bottomCorridor = Math.max(...blocking.map((r) => r.maxY)) + margin + laneOffset;
    const leftCorridor = Math.min(...blocking.map((r) => r.minX)) - margin + laneOffset;
    const rightCorridor = Math.max(...blocking.map((r) => r.maxX)) + margin + laneOffset;

    candidates.push([start, sExit, { x: sExit.x, y: topCorridor }, { x: eEntry.x, y: topCorridor }, eEntry, end]);
    candidates.push([start, sExit, { x: sExit.x, y: bottomCorridor }, { x: eEntry.x, y: bottomCorridor }, eEntry, end]);
    candidates.push([start, sExit, { x: leftCorridor, y: sExit.y }, { x: leftCorridor, y: eEntry.y }, eEntry, end]);
    candidates.push([start, sExit, { x: rightCorridor, y: sExit.y }, { x: rightCorridor, y: eEntry.y }, eEntry, end]);
  }

  const simplifiedCandidates = candidates.map((c) => simplifyOrthogonalPoints(c));
  const interiorOnly = (pts: Point[]) => {
    if (pts.length > 2) return pts.slice(1, -1);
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

export interface ConnectorCurveGeometry {
  start: Point;
  end: Point;
  control: Point;
  midOnCurve: Point;
  elbowPoints: Point[];
  elbowMid: Point;
  pathString: string;
}

export function computeConnectorGeometry(
  el: ExcalidrawElement,
  obstacles?: ExcalidrawElement[],
  laneOffset = 0
): ConnectorCurveGeometry {
  const baseX = typeof el.x === 'number' && Number.isFinite(el.x) ? el.x : 0;
  const baseY = typeof el.y === 'number' && Number.isFinite(el.y) ? el.y : 0;
  const baseW = typeof el.width === 'number' && Number.isFinite(el.width) ? el.width : 0;
  const baseH = typeof el.height === 'number' && Number.isFinite(el.height) ? el.height : 0;
  const pts =
    el.points && el.points.length >= 2
      ? el.points.map((pt) => ({
          x: typeof pt?.x === 'number' && Number.isFinite(pt.x) ? pt.x : 0,
          y: typeof pt?.y === 'number' && Number.isFinite(pt.y) ? pt.y : 0,
        }))
      : [
          { x: 0, y: 0 },
          { x: baseW, y: baseH },
        ];
  const start = { x: baseX + pts[0].x, y: baseY + pts[0].y };
  const end = { x: baseX + pts[pts.length - 1].x, y: baseY + pts[pts.length - 1].y };

  let control: Point;
  if (
    el.controlPoint &&
    typeof el.controlPoint.x === 'number' &&
    Number.isFinite(el.controlPoint.x) &&
    typeof el.controlPoint.y === 'number' &&
    Number.isFinite(el.controlPoint.y)
  ) {
    control = { x: baseX + el.controlPoint.x, y: baseY + el.controlPoint.y };
  } else if (el.arrowRouting === 'curved') {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.hypot(dx, dy) || 1;
    const offset = Math.min(72, Math.max(20, dist * 0.22)) + laneOffset;
    control = {
      x: (start.x + end.x) / 2 - (dy / dist) * offset,
      y: (start.y + end.y) / 2 + (dx / dist) * offset,
    };
  } else {
    control = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 + laneOffset };
  }

  const elbowPoints = computeOrthogonalRouteWithClearance(start, end, {
    startPort: el.startBinding?.port,
    endPort: el.endBinding?.port,
    manualControl: el.controlPoint ? control : null,
    startElementId: el.startBinding?.elementId,
    endElementId: el.endBinding?.elementId,
    obstacles,
    laneOffset,
  });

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

  const midOnCurve =
    el.arrowRouting === 'curved'
      ? {
          x: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
          y: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y,
        }
      : el.arrowRouting === 'elbow'
      ? elbowMid
      : { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };

  let pathString = '';
  if (el.arrowRouting === 'curved') {
    pathString = `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`;
  } else if (el.arrowRouting === 'elbow') {
    pathString =
      elbowPoints.length >= 2
        ? `M ${elbowPoints.map((p) => `${p.x} ${p.y}`).join(' L ')}`
        : `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  } else {
    pathString = `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  }

  return {
    start,
    end,
    control,
    midOnCurve,
    elbowPoints,
    elbowMid,
    pathString,
  };
}

/**
 * Assigns lateral lane offsets to parallel arrows between the same nodes to prevent overlapping.
 */
export function computeParallelLaneOffset(
  arrow: ExcalidrawElement,
  allElements: ExcalidrawElement[]
): number {
  const startId = arrow.startBinding?.elementId;
  const endId = arrow.endBinding?.elementId;
  if (!startId || !endId || startId === endId) return 0;

  const keyA = `${startId}->${endId}`;
  const keyB = `${endId}->${startId}`;

  const related = allElements.filter(
    (el) =>
      !el.isDeleted &&
      (el.type === 'arrow' || el.type === 'line') &&
      ((el.startBinding?.elementId === startId && el.endBinding?.elementId === endId) ||
        (el.startBinding?.elementId === endId && el.endBinding?.elementId === startId))
  );

  if (related.length <= 1) return 0;

  const index = related.findIndex((el) => el.id === arrow.id);
  if (index === -1) return 0;

  // Offset lanes symmetrically: index 0 -> -14px, index 1 -> +14px, etc.
  const step = 16;
  const half = (related.length - 1) / 2;
  return (index - half) * step;
}

/**
 * Immediate post-processing reconciler for newly drawn arrows:
 * Clips endpoints exactly to shape perimeters and calculates proper elbow or curved route.
 */
export function reconcileNewArrowBinding(
  draft: ExcalidrawElement,
  allElements: ExcalidrawElement[]
): ExcalidrawElement {
  if (draft.type !== 'arrow' && draft.type !== 'line') return draft;

  const byId = new Map(allElements.map((el) => [el.id, el]));
  const startTarget = draft.startBinding?.elementId ? byId.get(draft.startBinding.elementId) : undefined;
  const endTarget = draft.endBinding?.elementId ? byId.get(draft.endBinding.elementId) : undefined;

  const pts = draft.points && draft.points.length >= 2 ? draft.points : [{ x: 0, y: 0 }, { x: draft.width, y: draft.height }];
  let startPt = { x: draft.x + pts[0].x, y: draft.y + pts[0].y };
  let endPt = { x: draft.x + pts[pts.length - 1].x, y: draft.y + pts[pts.length - 1].y };

  if (startTarget && !startTarget.isDeleted) {
    const endB = endTarget ? getNormalizedBounds(endTarget) : null;
    const targetAnchor = endB ? { x: endB.centerX, y: endB.centerY } : endPt;
    const gap = draft.startBinding?.gap ?? 4;
    if (draft.startBinding?.port && draft.startBinding.port !== 'center') {
      const b = getNormalizedBounds(startTarget);
      switch (draft.startBinding.port) {
        case 'top': startPt = { x: b.centerX, y: b.minY - gap }; break;
        case 'right': startPt = { x: b.maxX + gap, y: b.centerY }; break;
        case 'bottom': startPt = { x: b.centerX, y: b.maxY + gap }; break;
        case 'left': startPt = { x: b.minX - gap, y: b.centerY }; break;
      }
    } else {
      const b = getNormalizedBounds(startTarget);
      const dx = targetAnchor.x - b.centerX;
      const dy = targetAnchor.y - b.centerY;
      const hw = b.width / 2 + gap;
      const hh = b.height / 2 + gap;
      const scaleX = Math.abs(dx) > 0.001 ? hw / Math.abs(dx) : Infinity;
      const scaleY = Math.abs(dy) > 0.001 ? hh / Math.abs(dy) : Infinity;
      const scale = Math.min(scaleX, scaleY);
      startPt = { x: b.centerX + dx * scale, y: b.centerY + dy * scale };
    }
  }

  if (endTarget && !endTarget.isDeleted) {
    const sourceAnchor = startPt;
    const gap = draft.endBinding?.gap ?? 4;
    if (draft.endBinding?.port && draft.endBinding.port !== 'center') {
      const b = getNormalizedBounds(endTarget);
      switch (draft.endBinding.port) {
        case 'top': endPt = { x: b.centerX, y: b.minY - gap }; break;
        case 'right': endPt = { x: b.maxX + gap, y: b.centerY }; break;
        case 'bottom': endPt = { x: b.centerX, y: b.maxY + gap }; break;
        case 'left': endPt = { x: b.minX - gap, y: b.centerY }; break;
      }
    } else {
      const b = getNormalizedBounds(endTarget);
      const dx = sourceAnchor.x - b.centerX;
      const dy = sourceAnchor.y - b.centerY;
      const hw = b.width / 2 + gap;
      const hh = b.height / 2 + gap;
      const scaleX = Math.abs(dx) > 0.001 ? hw / Math.abs(dx) : Infinity;
      const scaleY = Math.abs(dy) > 0.001 ? hh / Math.abs(dy) : Infinity;
      const scale = Math.min(scaleX, scaleY);
      endPt = { x: b.centerX + dx * scale, y: b.centerY + dy * scale };
    }
  }

  const laneOffset = computeParallelLaneOffset(draft, allElements);
  const tempArrow: ExcalidrawElement = {
    ...draft,
    x: startPt.x,
    y: startPt.y,
    width: endPt.x - startPt.x,
    height: endPt.y - startPt.y,
    points: [{ x: 0, y: 0 }, { x: endPt.x - startPt.x, y: endPt.y - startPt.y }],
  };

  const geom = computeConnectorGeometry(tempArrow, allElements, laneOffset);
  let finalPoints: Point[] = [{ x: 0, y: 0 }, { x: endPt.x - startPt.x, y: endPt.y - startPt.y }];

  if (draft.arrowRouting === 'elbow') {
    finalPoints = geom.elbowPoints.map((p) => ({
      x: p.x - startPt.x,
      y: p.y - startPt.y,
    }));
  }

  let finalControl: Point | null = null;
  if (draft.arrowRouting === 'curved') {
    finalControl = {
      x: geom.control.x - startPt.x,
      y: geom.control.y - startPt.y,
    };
  }

  return {
    ...draft,
    x: startPt.x,
    y: startPt.y,
    width: endPt.x - startPt.x,
    height: endPt.y - startPt.y,
    points: finalPoints,
    controlPoint: finalControl,
    version: draft.version + 1,
  };
}
