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
  laneColor?: string;
}

export interface ComputedFlowEdgeRoute {
  points: Point[];
  pathD: string;
  labelX: number;
  labelY: number;
  isBackward: boolean;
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
  rects: ObstacleRect[]
): { x: number; y: number } {
  if (pts.length < 2) return { x: pts[0]?.x ?? 0, y: pts[0]?.y ?? 0 };

  // Find candidate segment midpoints, preferring horizontal segments clear of obstacles
  const segments: Array<{
    mid: Point;
    len: number;
    isHorizontal: boolean;
    clear: boolean;
  }> = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 12) continue;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const isHorizontal = Math.abs(a.y - b.y) < 1;
    const clear = !rects.some(
      (r) =>
        mid.x >= r.minX - 24 &&
        mid.x <= r.maxX + 24 &&
        mid.y >= r.minY - 12 &&
        mid.y <= r.maxY + 12
    );
    segments.push({ mid, len, isHorizontal, clear });
  }

  if (segments.length === 0) {
    return {
      x: (pts[0].x + pts[pts.length - 1].x) / 2,
      y: (pts[0].y + pts[pts.length - 1].y) / 2 - 12,
    };
  }

  // Prefer longest clear horizontal segment (especially for backward corridors & lane jumps)
  const sorted = [...segments].sort((a, b) => {
    const scoreA = (a.clear ? 1000 : 0) + (a.isHorizontal ? 200 : 0) + a.len;
    const scoreB = (b.clear ? 1000 : 0) + (b.isHorizontal ? 200 : 0) + b.len;
    return scoreB - scoreA;
  });

  const best = sorted[0];
  return {
    x: Math.round(best.mid.x),
    y: Math.round(isBackward ? best.mid.y + 14 : best.mid.y - 12),
  };
}

/**
 * Computes an obstacle-avoiding orthogonal elbow route between two Flow nodes.
 * - Forward edges exit right and enter left, detouring cleanly around intervening nodes.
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
  const obstacleRects: ObstacleRect[] = [];
  const strictObstacleRects: ObstacleRect[] = [];
  const allBounds: ObstacleRect[] = [];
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
    if (r.id !== src.id && r.id !== dst.id) {
      obstacleRects.push(padded);
      strictObstacleRects.push(strict);
    }
  }

  const isBackward = dst.x < src.x + src.w - 8;
  const stub = 20;
  const candidates: Point[][] = [];

  if (!isBackward) {
    const start: Point = {
      x: src.x + src.w,
      y: Math.max(src.y + 12, Math.min(src.y + src.h - 12, src.y + src.h / 2 + outSpread)),
    };
    const end: Point = {
      x: dst.x,
      y: Math.max(dst.y + 12, Math.min(dst.y + dst.h - 12, dst.y + dst.h / 2 + inSpread)),
    };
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

    // Direct or standard midpoint Z-elbow first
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
    // Backward / Rework Loop routing: exit bottom (or top) cleanly, traverse a clear corridor, enter bottom (or left)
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

    const srcBottom: Point = { x: Math.round(src.x + src.w / 2 + outSpread), y: src.y + src.h };
    const dstBottom: Point = { x: Math.round(dst.x + dst.w / 2 + inSpread), y: dst.y + dst.h };
    const srcTop: Point = { x: Math.round(src.x + src.w / 2 + outSpread), y: src.y };
    const dstTop: Point = { x: Math.round(dst.x + dst.w / 2 + inSpread), y: dst.y };
    const dstLeft: Point = { x: dst.x, y: Math.round(dst.y + dst.h / 2) };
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
      // Bottom U-loop corridor (keeps arrow cleanly below intervening nodes and enters bottom/left of target)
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
    // Check interior segments against strict obstacle bounds
    const hitsObstacle = polylineIntersectsAny(pts, strictObstacleRects);
    const len = polylineLength(pts);
    const score = (hitsObstacle ? 100000 : 0) + len + pts.length * 12;
    if (score < bestScore) {
      bestScore = score;
      chosen = pts;
    }
  }

  const anchor = pickLabelAnchor(chosen, isBackward, allBounds);
  const halfPill = (options?.pillWidth ?? 110) / 2;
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
