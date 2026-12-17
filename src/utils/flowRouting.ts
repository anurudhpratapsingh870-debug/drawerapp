import {
  ObstacleRect,
  polylineIntersectsAny,
  polylineLength,
  simplifyOrthogonalPoints,
} from './connectorRouting';
import type { Point } from '../types/excalidraw';

export interface FlowNodeRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  shape?: 'circle' | 'diamond' | 'rect';
  laneColor?: string;
}

export interface ComputedFlowEdgeRoute {
  points: Point[];
  pathD: string;
  labelX: number;
  labelY: number;
  isBackward: boolean;
}

function getShapeExitPoint(
  rect: FlowNodeRect,
  side: 'right' | 'left' | 'top' | 'bottom',
  spread: number
): Point {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  if (rect.shape === 'circle') {
    const r = Math.min(rect.w, rect.h) / 2;
    if (side === 'right' || side === 'left') {
      const clampedDy = Math.max(-r * 0.68, Math.min(r * 0.68, spread));
      const dx = Math.sqrt(Math.max(0, r * r - clampedDy * clampedDy));
      return {
        x: Math.round(side === 'right' ? cx + dx : cx - dx),
        y: Math.round(cy + clampedDy),
      };
    }
    const clampedDx = Math.max(-r * 0.68, Math.min(r * 0.68, spread));
    const dy = Math.sqrt(Math.max(0, r * r - clampedDx * clampedDx));
    return {
      x: Math.round(cx + clampedDx),
      y: Math.round(side === 'bottom' ? cy + dy : cy - dy),
    };
  }
  if (rect.shape === 'diamond') {
    const hw = rect.w / 2;
    const hh = rect.h / 2;
    if (side === 'right' || side === 'left') {
      const clampedDy = Math.max(-hh * 0.45, Math.min(hh * 0.45, spread));
      const t = Math.abs(clampedDy) / Math.max(1, hh);
      const dx = hw * (1 - t);
      return {
        x: Math.round(side === 'right' ? cx + dx : cx - dx),
        y: Math.round(cy + clampedDy),
      };
    }
    const clampedDx = Math.max(-hw * 0.45, Math.min(hw * 0.45, spread));
    const t = Math.abs(clampedDx) / Math.max(1, hw);
    const dy = hh * (1 - t);
    return {
      x: Math.round(cx + clampedDx),
      y: Math.round(side === 'bottom' ? cy + dy : cy - dy),
    };
  }
  if (side === 'right' || side === 'left') {
    return {
      x: side === 'right' ? rect.x + rect.w : rect.x,
      y: Math.max(rect.y + 12, Math.min(rect.y + rect.h - 12, cy + spread)),
    };
  }
  return {
    x: Math.round(Math.max(rect.x + 14, Math.min(rect.x + rect.w - 14, cx + spread))),
    y: side === 'bottom' ? rect.y + rect.h : rect.y,
  };
}

function getDiamondCorners(rects: FlowNodeRect[]): Point[] {
  const corners: Point[] = [];
  for (const r of rects) {
    if (r.shape !== 'diamond') continue;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    corners.push(
      { x: cx, y: r.y },
      { x: r.x + r.w, y: cy },
      { x: cx, y: r.y + r.h },
      { x: r.x, y: cy }
    );
  }
  return corners;
}

function buildRoundedOrthogonalPath(pts: Point[], radius = 7): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  if (pts.length === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;

  const parts: string[] = [`M ${Math.round(pts[0].x)} ${Math.round(pts[0].y)}`];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1);

    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2);

    if (len1 < 2 || len2 < 2) {
      parts.push(`L ${Math.round(curr.x)} ${Math.round(curr.y)}`);
      continue;
    }

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const pInX = curr.x - (dx1 / len1) * r;
    const pInY = curr.y - (dy1 / len1) * r;
    const pOutX = curr.x + (dx2 / len2) * r;
    const pOutY = curr.y + (dy2 / len2) * r;

    parts.push(`L ${Math.round(pInX)} ${Math.round(pInY)}`);
    parts.push(`Q ${Math.round(curr.x)} ${Math.round(curr.y)} ${Math.round(pOutX)} ${Math.round(pOutY)}`);
  }

  const last = pts[pts.length - 1];
  parts.push(`L ${Math.round(last.x)} ${Math.round(last.y)}`);
  return parts.join(' ');
}

function pickLabelAnchor(
  pts: Point[],
  isBackward: boolean,
  rects: ObstacleRect[],
  strictRects: ObstacleRect[],
  diamondCorners: Point[],
  halfPill: number
): { x: number; y: number } {
  if (pts.length < 2) return { x: pts[0]?.x ?? 0, y: pts[0]?.y ?? 0 };

  const candidates: Array<{
    x: number;
    y: number;
    len: number;
    isHorizontal: boolean;
    clearStrict: boolean;
    clearRect: boolean;
    clearDiamond: boolean;
    offsetPenalty: number;
  }> = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 12) continue;
    const isHorizontal = Math.abs(a.y - b.y) < 1;
    const fracs = len >= 60 ? [0.5, 0.32, 0.68] : [0.5];
    const yOffsets = isHorizontal ? (isBackward ? [14, 52, -52] : [-14, -52, 54]) : [0, -16, 16];
    for (const f of fracs) {
      const pt = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
      for (let oi = 0; oi < yOffsets.length; oi++) {
        const labelX = pt.x;
        const labelY = Math.max(14, pt.y + yOffsets[oi]);
        const pillMinX = labelX - halfPill - 4;
        const pillMaxX = labelX + halfPill + 4;
        const pillMinY = labelY - 11;
        const pillMaxY = labelY + 11;

        const clearStrict = !strictRects.some(
          (r) =>
            pillMaxX > r.minX &&
            pillMinX < r.maxX &&
            pillMaxY > r.minY &&
            pillMinY < r.maxY
        );
        const clearRect = !rects.some(
          (r) =>
            pillMaxX > r.minX &&
            pillMinX < r.maxX &&
            pillMaxY > r.minY &&
            pillMinY < r.maxY
        );
        const clearDiamond = !diamondCorners.some(
          (c) =>
            Math.hypot(labelX - c.x, labelY - c.y) < 26 ||
            (c.x >= pillMinX - 8 && c.x <= pillMaxX + 8 && c.y >= pillMinY - 8 && c.y <= pillMaxY + 8)
        );
        candidates.push({
          x: labelX,
          y: labelY,
          len,
          isHorizontal,
          clearStrict,
          clearRect,
          clearDiamond,
          offsetPenalty: oi * 45,
        });
      }
    }
  }

  if (candidates.length === 0) {
    return {
      x: (pts[0].x + pts[pts.length - 1].x) / 2,
      y: (pts[0].y + pts[pts.length - 1].y) / 2 - 14,
    };
  }

  const sorted = [...candidates].sort((a, b) => {
    const scoreA =
      (a.clearDiamond ? 2000 : 0) +
      (a.clearStrict ? 1500 : 0) +
      (a.clearRect ? 600 : 0) +
      (a.isHorizontal ? 250 : 0) +
      a.len -
      a.offsetPenalty;
    const scoreB =
      (b.clearDiamond ? 2000 : 0) +
      (b.clearStrict ? 1500 : 0) +
      (b.clearRect ? 600 : 0) +
      (b.isHorizontal ? 250 : 0) +
      b.len -
      b.offsetPenalty;
    return scoreB - scoreA;
  });

  const best = sorted[0];
  const lx = Math.round(best.x);
  let ly = Math.round(best.y);
  if (!best.clearDiamond && diamondCorners.length > 0) {
    // Push away vertically so clearance >= 26px from nearest corner
    ly = isBackward ? ly + 18 : Math.max(16, ly - 18);
  }
  return { x: lx, y: ly };
}

/**
 * Computes an obstacle-avoiding orthogonal elbow route between two Flow nodes.
 * - Forward edges exit right and enter left (respecting circular/diamond contours).
 * - Backward / rework loops route around bottom/top lane corridors without cutting through nodes.
 * - Parallel sibling branches spread deterministically to avoid overlapping labels/strokes.
 */
export function computeFlowEdgeRoute(
  src: FlowNodeRect,
  dst: FlowNodeRect,
  allRects: Iterable<FlowNodeRect>,
  options?: {
    outIndex?: number;
    outCount?: number;
    inIndex?: number;
    inCount?: number;
    loopIndex?: number;
    canvasWidth?: number;
    pillWidth?: number;
    margin?: number;
    isCrossPool?: boolean;
  }
): ComputedFlowEdgeRoute {
  const margin = options?.margin ?? 16;
  const outIdx = options?.outIndex ?? 0;
  const outCount = Math.max(1, options?.outCount ?? 1);
  const inIdx = options?.inIndex ?? 0;
  const inCount = Math.max(1, options?.inCount ?? 1);
  const loopIdx = options?.loopIndex ?? 0;

  const outSpread = outCount > 1 ? (outIdx - (outCount - 1) / 2) * 14 : 0;
  const inSpread = inCount > 1 ? (inIdx - (inCount - 1) / 2) * 12 : 0;

  const allArray = Array.from(allRects);
  const diamondCorners = getDiamondCorners(allArray);
  const obstacleRects: ObstacleRect[] = [];
  const strictObstacleRects: ObstacleRect[] = [];
  const allBounds: ObstacleRect[] = [];
  const strictAllBounds: ObstacleRect[] = [];
  for (const r of allArray) {
    const padded: ObstacleRect = {
      id: r.id,
      minX: r.x - margin,
      minY: r.y - margin,
      maxX: r.x + r.w + margin,
      maxY: r.y + r.h + margin,
    };
    const strict: ObstacleRect = {
      id: r.id,
      minX: r.x - 3,
      minY: r.y - 3,
      maxX: r.x + r.w + 3,
      maxY: r.y + r.h + 3,
    };
    allBounds.push(padded);
    strictAllBounds.push(strict);
    if (r.id !== src.id && r.id !== dst.id) {
      obstacleRects.push(padded);
      strictObstacleRects.push(strict);
    }
  }

  const isCrossPoolVertical =
    Boolean(options?.isCrossPool) &&
    Math.abs(src.x + src.w / 2 - (dst.x + dst.w / 2)) < Math.max(src.w, dst.w) + 60 &&
    Math.abs(dst.y - src.y) > 80;
  const isBackward = !isCrossPoolVertical && dst.x < src.x + src.w - 8;
  const stub = 22;
  const candidates: Point[][] = [];

  if (isCrossPoolVertical) {
    const goingDown = dst.y > src.y;
    const start = getShapeExitPoint(src, goingDown ? 'bottom' : 'top', outSpread);
    const end = getShapeExitPoint(dst, goingDown ? 'top' : 'bottom', inSpread);
    const midY = Math.round((start.y + end.y) / 2);
    candidates.push([start, { x: start.x, y: midY }, { x: end.x, y: midY }, end]);
  } else if (!isBackward) {
    const start = getShapeExitPoint(src, 'right', outSpread);
    const end = getShapeExitPoint(dst, 'left', inSpread);
    const gap = Math.max(8, end.x - start.x);
    const spanMinX = Math.min(start.x, end.x) - margin;
    const spanMaxX = Math.max(start.x, end.x) + margin;
    const spanMinY = Math.min(start.y, end.y) - 48;
    const spanMaxY = Math.max(start.y, end.y) + 48;

    const blocking = strictObstacleRects.filter(
      (r) => !(r.maxX < spanMinX || r.minX > spanMaxX || r.maxY < spanMinY || r.minY > spanMaxY)
    );

    let sStub = Math.min(stub, Math.max(6, gap / 2 - 4));
    let eStub = sStub;
    if (blocking.length > 0) {
      const aheadLeft = Math.min(...blocking.map((r) => r.minX));
      const behindRight = Math.max(...blocking.map((r) => r.maxX));
      if (aheadLeft > start.x + 6) {
        sStub = Math.min(sStub, Math.max(6, Math.round((aheadLeft - start.x) / 2)));
      }
      if (end.x > behindRight + 6) {
        eStub = Math.min(eStub, Math.max(6, Math.round((end.x - behindRight) / 2)));
      }
    }

    const sExit: Point = { x: start.x + sStub, y: start.y };
    const eEntry: Point = { x: end.x - eStub, y: end.y };
    const midX = Math.round((sExit.x + eEntry.x) / 2 + (outCount > 1 ? (outIdx - (outCount - 1) / 2) * 14 : 0));

    if (Math.abs(start.y - end.y) < 3) {
      candidates.push([start, end]);
    }
    candidates.push([start, sExit, { x: midX, y: sExit.y }, { x: midX, y: eEntry.y }, eEntry, end]);

    if (blocking.length > 0) {
      const topCorridor = Math.max(8, Math.min(...blocking.map((r) => r.minY)) - 14 - outIdx * 10);
      const bottomCorridor = Math.max(...blocking.map((r) => r.maxY)) + 14 + outIdx * 10;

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

      for (const blk of blocking) {
        const aboveY = Math.max(8, blk.minY - 12);
        const belowY = blk.maxY + 12;
        candidates.push([
          start,
          sExit,
          { x: sExit.x, y: aboveY },
          { x: eEntry.x, y: aboveY },
          eEntry,
          end,
        ]);
        candidates.push([
          start,
          sExit,
          { x: sExit.x, y: belowY },
          { x: eEntry.x, y: belowY },
          eEntry,
          end,
        ]);
      }
    }
  } else {
    const isTargetAbove = dst.y + dst.h / 2 < src.y + src.h / 2 - 20;
    const corridorPad = 20 + loopIdx * 14;

    const spanMinX = Math.min(dst.x, src.x) - margin;
    const spanMaxX = Math.max(dst.x + dst.w, src.x + src.w) + margin;
    const spanMinY = Math.min(dst.y, src.y) - margin;
    const spanMaxY = Math.max(dst.y + dst.h, src.y + src.h) + margin;
    const corridorObstacles = allBounds.filter(
      (r) => !(r.maxX < spanMinX || r.minX > spanMaxX || r.maxY < spanMinY || r.minY > spanMaxY)
    );

    const lowY = Math.max(
      src.y + src.h + corridorPad,
      dst.y + dst.h + corridorPad,
      ...(corridorObstacles.length > 0 ? corridorObstacles.map((r) => r.maxY + 12 + loopIdx * 12) : [0])
    );
    const highY = Math.max(
      10,
      Math.min(
        src.y - corridorPad,
        dst.y - corridorPad,
        ...(corridorObstacles.length > 0 ? corridorObstacles.map((r) => r.minY - 12 - loopIdx * 12) : [99999])
      )
    );

    const srcBottom = getShapeExitPoint(src, 'bottom', outSpread);
    const dstBottom = getShapeExitPoint(dst, 'bottom', inSpread);
    const srcTop = getShapeExitPoint(src, 'top', outSpread);
    const dstTop = getShapeExitPoint(dst, 'top', inSpread);
    const dstLeft = getShapeExitPoint(dst, 'left', 0);
    const dstLeftStubX = Math.max(8, dst.x - 22 - loopIdx * 8);

    if (isTargetAbove) {
      candidates.push([
        srcTop,
        { x: srcTop.x, y: highY },
        { x: dstBottom.x, y: highY },
        dstBottom,
      ]);
      candidates.push([
        srcBottom,
        { x: srcBottom.x, y: lowY },
        { x: dstLeftStubX, y: lowY },
        { x: dstLeftStubX, y: dstLeft.y },
        dstLeft,
      ]);
    } else {
      candidates.push([
        srcBottom,
        { x: srcBottom.x, y: lowY },
        { x: dstBottom.x, y: lowY },
        dstBottom,
      ]);
      candidates.push([
        srcBottom,
        { x: srcBottom.x, y: lowY },
        { x: dstLeftStubX, y: lowY },
        { x: dstLeftStubX, y: dstLeft.y },
        dstLeft,
      ]);
      candidates.push([
        srcTop,
        { x: srcTop.x, y: highY },
        { x: dstTop.x, y: highY },
        dstTop,
      ]);
    }
  }

  const simplified = candidates.map((c) => simplifyOrthogonalPoints(c));

  let chosen = simplified[0];
  let bestScore = Infinity;

  for (const pts of simplified) {
    const hitsObstacle = polylineIntersectsAny(pts, strictObstacleRects);
    const len = polylineLength(pts);
    const score = (hitsObstacle ? 100000 : 0) + len + pts.length * 12;
    if (score < bestScore) {
      bestScore = score;
      chosen = pts;
    }
  }

  const halfPill = (options?.pillWidth ?? 110) / 2;
  const anchor = pickLabelAnchor(
    chosen,
    isBackward,
    allBounds,
    strictAllBounds,
    diamondCorners,
    halfPill
  );
  const maxCanvasW = options?.canvasWidth ?? 1400;
  const clampedLabelX = Math.max(
    halfPill + 16,
    Math.min(maxCanvasW - halfPill - 16, anchor.x)
  );

  return {
    points: chosen,
    pathD: buildRoundedOrthogonalPath(chosen, 7),
    labelX: Math.round(clampedLabelX),
    labelY: Math.round(Math.max(16, anchor.y)),
    isBackward,
  };
}

/**
 * Sugiyama-inspired left-to-right topological layered layout per swimlane.
 * Places Start/root nodes at layer 0, advances forward through DAG edges (skipping back-edges cleanly),
 * avoids stacking nodes vertically at the exact same x inside the same swimlane, and keeps docked
 * boundary events anchored to their host Task.
 */
export function computeSugiyamaAutoArrange<
  N extends {
    id: string;
    laneId: string;
    type: string;
    x: number;
    attachedToNodeId?: string;
    attachedOffsetPct?: number;
  },
  E extends { sourceId: string; targetId: string }
>(
  lanes: Array<{ id: string }>,
  nodes: N[],
  edges: E[]
): N[] {
  if (nodes.length === 0) return nodes;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const laneOrder = new Map(lanes.map((l, idx) => [l.id, idx]));

  // Primary layout nodes exclude boundary events docked onto a valid host task
  const dockedIds = new Set(
    nodes.filter((n) => n.attachedToNodeId && nodeMap.has(n.attachedToNodeId)).map((n) => n.id)
  );
  const primaryNodes = nodes.filter((n) => !dockedIds.has(n.id));

  const outMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const n of primaryNodes) {
    outMap.set(n.id, []);
    inDegree.set(n.id, 0);
  }
  for (const e of edges) {
    if (e.sourceId === e.targetId) continue;
    const srcPrimary =
      dockedIds.has(e.sourceId) && nodeMap.get(e.sourceId)?.attachedToNodeId
        ? nodeMap.get(e.sourceId)!.attachedToNodeId!
        : e.sourceId;
    const dstPrimary = e.targetId;
    if (outMap.has(srcPrimary) && inDegree.has(dstPrimary) && srcPrimary !== dstPrimary) {
      outMap.get(srcPrimary)!.push(dstPrimary);
      inDegree.set(dstPrimary, (inDegree.get(dstPrimary) || 0) + 1);
    }
  }

  // Kahn-like longest-path layer assignment with cycle breaking by original X
  const layerById = new Map<string, number>();
  const starts = primaryNodes.filter((n) => n.type === 'start' || (inDegree.get(n.id) || 0) === 0);
  const seeds = starts.length > 0 ? starts : [[...primaryNodes].sort((a, b) => a.x - b.x)[0]];

  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [...seeds]
    .sort((a, b) => a.x - b.x)
    .map((n, idx) => ({ id: n.id, depth: n.type === 'start' ? 0 : idx === 0 ? 0 : 0 }));

  for (const item of queue) {
    layerById.set(item.id, item.depth);
  }

  let safety = 0;
  const maxSteps = primaryNodes.length * primaryNodes.length + 16;
  while (queue.length > 0 && safety++ < maxSteps) {
    const cur = queue.shift()!;
    visited.add(cur.id);
    const outs = outMap.get(cur.id) || [];
    for (const nextId of outs) {
      const nextNode = nodeMap.get(nextId);
      const curNode = nodeMap.get(cur.id);
      if (!nextNode || !curNode) continue;
      // Do not push back-edges forward if already visited at an earlier layer
      if (visited.has(nextId) && (layerById.get(nextId) ?? 0) <= cur.depth) {
        continue;
      }
      const nextDepth = cur.depth + 1;
      if ((layerById.get(nextId) ?? -1) < nextDepth && nextDepth <= primaryNodes.length) {
        layerById.set(nextId, nextDepth);
        queue.push({ id: nextId, depth: nextDepth });
      }
    }
  }

  // Place any unreachable components after reachable layers or by X order
  let maxLayer = Math.max(0, ...Array.from(layerById.values()));
  const unvisited = primaryNodes.filter((n) => !layerById.has(n.id)).sort((a, b) => a.x - b.x);
  unvisited.forEach((n, idx) => {
    layerById.set(n.id, maxLayer + 1 + idx);
  });
  maxLayer = Math.max(0, ...Array.from(layerById.values()));

  // Terminal nodes (`end` / `end_error`) align at maxLayer cleanly
  for (const n of primaryNodes) {
    if ((n.type === 'end' || n.type === 'end_error') && (outMap.get(n.id)?.length || 0) === 0) {
      layerById.set(n.id, Math.max(layerById.get(n.id) ?? maxLayer, maxLayer));
    }
  }

  // Resolve same-(laneId, layer) collisions by shifting subsequent nodes horizontally
  const occupiedSlots = new Set<string>();
  const orderedPrimary = [...primaryNodes].sort((a, b) => {
    const la = layerById.get(a.id) ?? 0;
    const lb = layerById.get(b.id) ?? 0;
    if (la !== lb) return la - lb;
    const laneA = laneOrder.get(a.laneId) ?? 0;
    const laneB = laneOrder.get(b.laneId) ?? 0;
    if (laneA !== laneB) return laneA - laneB;
    return a.x - b.x;
  });

  const finalLayer = new Map<string, number>();
  for (const n of orderedPrimary) {
    let col = layerById.get(n.id) ?? 0;
    while (occupiedSlots.has(`${n.laneId}:${col}`)) {
      col += 1;
    }
    occupiedSlots.add(`${n.laneId}:${col}`);
    finalLayer.set(n.id, col);
  }

  const xById = new Map<string, number>();
  for (const n of primaryNodes) {
    const col = finalLayer.get(n.id) ?? 0;
    const isCircle =
      n.type === 'start' ||
      n.type === 'end' ||
      n.type === 'end_error' ||
      n.type === 'timer_event' ||
      n.type === 'intermediate_message' ||
      n.type === 'boundary_sla_event';
    const centerOffset = isCircle ? 42 : 0;
    xById.set(n.id, 56 + col * 224 + centerOffset);
  }

  return nodes.map((n) => {
    if (dockedIds.has(n.id) && n.attachedToNodeId) {
      const host = nodeMap.get(n.attachedToNodeId);
      const hostX = xById.get(n.attachedToNodeId) ?? host?.x ?? n.x;
      const pct = n.attachedOffsetPct ?? 0.78;
      return {
        ...n,
        laneId: host ? host.laneId : n.laneId,
        x: Math.round(hostX + 186 * pct - 18),
      };
    }
    const nextX = xById.get(n.id);
    return nextX !== undefined ? { ...n, x: nextX } : n;
  });
}

