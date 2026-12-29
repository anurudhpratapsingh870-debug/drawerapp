/**
 * Connector Routing Engine: Draggable Elbow Segment Handles & Line Jump Arcs (Bridge Arcs).
 * Provides parity with FigJam / Miro / Lucidchart technical diagramming.
 */

export interface Point2D {
  x: number;
  y: number;
}

export interface SegmentIntersection {
  point: Point2D;
  segmentIndex: number;
  t: number;
}

export interface ElbowSegmentHandle {
  segmentIndex: number;
  midpoint: Point2D;
  orientation: 'horizontal' | 'vertical';
}

/**
 * Computes intersection point between segment [p1, p2] and [p3, p4].
 * Returns null if segments do not intersect or are collinear/coincident at endpoints.
 */
export function computeSegmentIntersection(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  p4: Point2D,
  endpointPadding = 4
): Point2D | null {
  const d1x = p2.x - p1.x;
  const d1y = p2.y - p1.y;
  const d2x = p4.x - p3.x;
  const d2y = p4.y - p3.y;

  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-6) return null; // Parallel or collinear

  const u = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / denom;
  const v = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / denom;

  const len1 = Math.hypot(d1x, d1y);
  const len2 = Math.hypot(d2x, d2y);
  if (len1 < endpointPadding * 2 || len2 < endpointPadding * 2) return null;

  const pad1 = endpointPadding / len1;
  const pad2 = endpointPadding / len2;

  if (u >= pad1 && u <= 1 - pad1 && v >= pad2 && v <= 1 - pad2) {
    return {
      x: p1.x + u * d1x,
      y: p1.y + u * d1y,
    };
  }
  return null;
}

/**
 * Finds all intersections of a polyline against other crossing polylines.
 */
export function findPolylineCrossings(
  subjectPolyline: Point2D[],
  otherPolylines: Point2D[][],
  endpointPadding = 6
): SegmentIntersection[] {
  const crossings: SegmentIntersection[] = [];

  for (let i = 0; i < subjectPolyline.length - 1; i++) {
    const a1 = subjectPolyline[i];
    const a2 = subjectPolyline[i + 1];
    const segLen = Math.hypot(a2.x - a1.x, a2.y - a1.y);
    if (segLen <= endpointPadding * 2) continue;

    for (const other of otherPolylines) {
      for (let j = 0; j < other.length - 1; j++) {
        const b1 = other[j];
        const b2 = other[j + 1];
        const pt = computeSegmentIntersection(a1, a2, b1, b2, endpointPadding);
        if (pt) {
          const t = Math.hypot(pt.x - a1.x, pt.y - a1.y) / segLen;
          crossings.push({ point: pt, segmentIndex: i, t });
        }
      }
    }
  }

  // Sort crossings along the polyline order
  return crossings.sort((a, b) => {
    if (a.segmentIndex !== b.segmentIndex) return a.segmentIndex - b.segmentIndex;
    return a.t - b.t;
  });
}

/**
 * Builds an SVG path string or Canvas instructions with semicircular jump arcs over crossing lines.
 */
export function buildJumpArcPolylineSVGPath(
  polyline: Point2D[],
  crossings: SegmentIntersection[],
  arcRadius = 7
): string {
  if (polyline.length < 2) return '';
  if (crossings.length === 0) {
    return polyline.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  }

  let d = `M ${polyline[0].x.toFixed(1)} ${polyline[0].y.toFixed(1)}`;

  for (let i = 0; i < polyline.length - 1; i++) {
    const pStart = polyline[i];
    const pEnd = polyline[i + 1];
    const dx = pEnd.x - pStart.x;
    const dy = pEnd.y - pStart.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) continue;

    const ux = dx / len;
    const uy = dy / len;
    // Normal vector perpendicular to segment for the arch hump
    const nx = -uy;
    const ny = ux;

    const segCrossings = crossings
      .filter((crossing) => crossing.segmentIndex === i && Number.isFinite(crossing.t))
      .sort((a, b) => a.t - b.t);
    let currDist = 0;

    for (const c of segCrossings) {
      const hitDist = c.t * len;
      if (hitDist <= currDist || hitDist < 0 || hitDist > len) continue;
      const arcStartDist = Math.max(currDist, hitDist - arcRadius);
      const arcEndDist = Math.min(len, hitDist + arcRadius);
      if (arcEndDist <= arcStartDist) continue;

      // Line to start of arc
      const bx = pStart.x + ux * arcStartDist;
      const by = pStart.y + uy * arcStartDist;
      d += ` L ${bx.toFixed(1)} ${by.toFixed(1)}`;

      // Semicircular arc over crossing
      const ex = pStart.x + ux * arcEndDist;
      const ey = pStart.y + uy * arcEndDist;
      // Arc radius r, large-arc-flag 0, sweep-flag 1
      d += ` A ${arcRadius} ${arcRadius} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;

      currDist = arcEndDist;
    }

    // Line to segment end
    d += ` L ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`;
  }

  return d;
}

/**
 * Computes midpoint drag handles for every interior segment of an elbow connector.
 */
export function getElbowSegmentHandles(elbowPoints: Point2D[]): ElbowSegmentHandle[] {
  if (elbowPoints.length < 3) return [];
  const handles: ElbowSegmentHandle[] = [];

  for (let i = 0; i < elbowPoints.length - 1; i++) {
    const p1 = elbowPoints[i];
    const p2 = elbowPoints[i + 1];
    const dx = Math.abs(p2.x - p1.x);
    const dy = Math.abs(p2.y - p1.y);
    const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);

    if (segLen < 16) continue;

    const orientation = dx >= dy ? 'horizontal' : 'vertical';
    handles.push({
      segmentIndex: i,
      midpoint: {
        x: Number(((p1.x + p2.x) / 2).toFixed(1)),
        y: Number(((p1.y + p2.y) / 2).toFixed(1)),
      },
      orientation,
    });
  }

  return handles;
}

/**
 * Hit tests world point against elbow segment handles.
 */
export function hitTestElbowSegmentHandle(
  handles: ElbowSegmentHandle[],
  worldPoint: Point2D,
  tolerance = 8
): ElbowSegmentHandle | null {
  for (const h of handles) {
    if (Math.hypot(worldPoint.x - h.midpoint.x, worldPoint.y - h.midpoint.y) <= tolerance) {
      return h;
    }
  }
  return null;
}
