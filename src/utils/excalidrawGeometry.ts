import type { ArrowBinding, ExcalidrawElement, Point } from '../types/excalidraw.ts';
import { getNormalizedBounds } from './excalidrawEngine.ts';
import { computeConnectorGeometry, computeParallelLaneOffset } from './connectorRouting.ts';
export { getNormalizedBounds };

export function computeErdTableMetrics(height: number, bodyRowCount: number): { headerH: number; rowH: number } {
  const headerH = height >= 90 ? 38 : Math.max(28, height * 0.34);
  const rowH = bodyRowCount > 0 ? (height - headerH) / bodyRowCount : height - headerH;
  return { headerH, rowH };
}

export function getErdTableRowCenterY(
  el: Pick<ExcalidrawElement, 'y' | 'height' | 'tableData'>,
  columnName?: string
): number | null {
  const rows = el.tableData?.rows;
  if (!rows || rows.length <= 1 || !columnName) return null;
  const bodyRows = rows.slice(1);
  const targetLower = columnName.trim().toLowerCase();
  const colIdx = bodyRows.findIndex((r) => (r[0] || '').trim().toLowerCase() === targetLower);
  if (colIdx < 0) return null;
  const { headerH, rowH } = computeErdTableMetrics(el.height, bodyRows.length);
  return el.y + headerH + colIdx * rowH + rowH / 2;
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate';
export type ConnectorEndpointHandle = 'start' | 'end';

export interface BoundsRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface SnapGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
}

export interface ApplyResizeOptions {
  lockAspectRatio?: boolean;
  scaleFontSize?: boolean;
  measureTextHeight?: (width: number, fontSize: number) => number;
}

/**
 * Computes combined bounding box for one or more selected elements.
 */
export function getSelectionBounds(
  elements: ExcalidrawElement[],
  selectedIds: string[]
): BoundsRect | null {
  const selected = elements.filter((el) => !el.isDeleted && selectedIds.includes(el.id));
  if (selected.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of selected) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }

  const width = maxX - minX;
  const height = maxY - minY;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    centerX: minX + width / 2,
    centerY: minY + height / 2,
  };
}

/**
 * Returns handle world positions for a given selection bounding box.
 */
export function getHandlePositions(bounds: BoundsRect, zoom = 1): Record<ResizeHandle, Point> {
  const pad = 6 / Math.max(zoom, 0.25);
  const minX = bounds.minX - pad;
  const minY = bounds.minY - pad;
  const maxX = bounds.maxX + pad;
  const maxY = bounds.maxY + pad;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return {
    nw: { x: minX, y: minY },
    n: { x: cx, y: minY },
    ne: { x: maxX, y: minY },
    e: { x: maxX, y: cy },
    se: { x: maxX, y: maxY },
    s: { x: cx, y: maxY },
    sw: { x: minX, y: maxY },
    w: { x: minX, y: cy },
    rotate: { x: cx, y: minY - 26 / Math.max(zoom, 0.25) },
  };
}

/**
 * Hit-tests the 8 resize handles + top rotation handle around a selection box.
 */
export function hitTestSelectionHandle(
  bounds: BoundsRect,
  worldPoint: Point,
  zoom = 1,
  angle = 0
): ResizeHandle | null {
  // Un-rotate world point around selection center when element is rotated
  const localPt = angle !== 0 ? rotatePoint(worldPoint, { x: bounds.centerX, y: bounds.centerY }, -angle) : worldPoint;
  const handles = getHandlePositions(bounds, zoom);
  const radius = 10 / Math.max(zoom, 0.25);

  const order: ResizeHandle[] = ['rotate', 'nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w'];
  for (const h of order) {
    const hp = handles[h];
    if (Math.hypot(localPt.x - hp.x, localPt.y - hp.y) <= radius) {
      return h;
    }
  }
  return null;
}

/**
 * Returns world coordinates of the start and end endpoints of an arrow/line.
 */
export function getConnectorEndpointHandles(el: ExcalidrawElement): { start: Point; end: Point } {
  const pts =
    el.points && el.points.length >= 2
      ? el.points
      : [
          { x: 0, y: 0 },
          { x: el.width, y: el.height },
        ];
  return {
    start: { x: el.x + pts[0].x, y: el.y + pts[0].y },
    end: { x: el.x + pts[pts.length - 1].x, y: el.y + pts[pts.length - 1].y },
  };
}

/**
 * Hit-tests direct start/end endpoint handles on a selected connector.
 */
export function hitTestConnectorEndpoint(
  el: ExcalidrawElement,
  worldPoint: Point,
  zoom = 1
): ConnectorEndpointHandle | null {
  if (el.type !== 'arrow' && el.type !== 'line') return null;
  const { start, end } = getConnectorEndpointHandles(el);
  const radius = 7.5 / Math.max(zoom, 0.25);
  if (Math.hypot(worldPoint.x - end.x, worldPoint.y - end.y) <= radius) return 'end';
  if (Math.hypot(worldPoint.x - start.x, worldPoint.y - start.y) <= radius) return 'start';
  return null;
}

/**
 * Computes CSS resize cursor accounting for element rotation angle.
 */
export function getRotatedResizeCursor(handle: ResizeHandle | ConnectorEndpointHandle, angleRad = 0): string {
  if (handle === 'rotate') return 'grab';
  if (handle === 'start' || handle === 'end') return 'crosshair';
  const baseDegMap: Record<Exclude<ResizeHandle, 'rotate'>, number> = {
    e: 0,
    se: 45,
    s: 90,
    sw: 135,
    w: 180,
    nw: 225,
    n: 270,
    ne: 315,
  };
  const deg = (((baseDegMap[handle] + (angleRad * 180) / Math.PI) % 180) + 180) % 180;
  if (deg < 22.5 || deg >= 157.5) return 'ew-resize';
  if (deg < 67.5) return 'nwse-resize';
  if (deg < 112.5) return 'ns-resize';
  return 'nesw-resize';
}

export function rotatePoint(point: Point, center: Point, angleRad: number): Point {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

/**
 * Word-wraps text cleanly to fit inside `maxWidth` without mid-word overflow.
 */
export function wrapTextLinesToWidth(
  text: string,
  maxWidth: number,
  fontSize: number,
  measureTextWidth?: (str: string) => number
): string[] {
  const measure =
    measureTextWidth ||
    ((str: string) => str.length * Math.max(5.5, fontSize * 0.56));
  const usableWidth = Math.max(24, maxWidth);
  const rawLines = (text || '').split('\n');
  const lines: string[] = [];

  for (const rawLine of rawLines) {
    if (!rawLine) {
      lines.push('');
      continue;
    }
    if (measure(rawLine) <= usableWidth) {
      lines.push(rawLine);
      continue;
    }
    const words = rawLine.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= usableWidth) {
        current = candidate;
        continue;
      }
      if (current) {
        lines.push(current);
        current = '';
      }
      // Break ultra-long unbroken tokens across lines if needed
      if (measure(word) > usableWidth) {
        let sliceBuf = '';
        for (const ch of word) {
          const nextSlice = sliceBuf + ch;
          if (measure(nextSlice) > usableWidth && sliceBuf) {
            lines.push(sliceBuf);
            sliceBuf = ch;
          } else {
            sliceBuf = nextSlice;
          }
        }
        current = sliceBuf;
      } else {
        current = word;
      }
    }
    if (current || rawLine.endsWith(' ')) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : [''];
}

export function computeWrappedTextHeight(
  text: string,
  containerWidth: number,
  fontSize: number,
  fontFamily?: number,
  paddingX = 16,
  paddingY = 12,
  measureTextWidth?: (str: string) => number
): number {
  const effSize =
    fontFamily === 6
      ? Math.round(fontSize * 1.12 * 10) / 10
      : fontSize;
  const lines = wrapTextLinesToWidth(
    text,
    Math.max(28, containerWidth - paddingX),
    effSize,
    measureTextWidth
  );
  const lineHeight = effSize * 1.38;
  return Math.max(
    Math.ceil(effSize * 1.38 + paddingY),
    Math.ceil(lines.length * lineHeight + paddingY)
  );
}

/**
 * Computes new element geometry when dragging any of the 8 resize handles.
 * Supports rotated frames (pinning opposite corner in world space), dominant-axis
 * aspect ratio lock, line/arrow point scaling without cross-axis snapping, and
 * text corner font scaling vs horizontal side reflow.
 */
export function applyResizeToElement(
  initial: ExcalidrawElement,
  handle: Exclude<ResizeHandle, 'rotate'>,
  dx: number,
  dy: number,
  lockOrOptions: boolean | ApplyResizeOptions = false
): ExcalidrawElement {
  const options: ApplyResizeOptions =
    typeof lockOrOptions === 'boolean' ? { lockAspectRatio: lockOrOptions } : lockOrOptions;
  const lockAspectRatio = Boolean(options.lockAspectRatio);
  const b = getNormalizedBounds(initial);
  const angle = initial.angle || 0;

  // Project world drag delta into element-local axes so rotated elements resize intuitively
  const cosNeg = Math.cos(-angle);
  const sinNeg = Math.sin(-angle);
  const localDx = angle !== 0 ? dx * cosNeg - dy * sinNeg : dx;
  const localDy = angle !== 0 ? dx * sinNeg + dy * cosNeg : dy;

  // Special handling for connectors & lines (may have 0 width or 0 height)
  if (initial.type === 'arrow' || initial.type === 'line') {
    let minX = b.minX;
    let minY = b.minY;
    let maxX = b.maxX;
    let maxY = b.maxY;

    if (handle.includes('w')) minX += localDx;
    if (handle.includes('e')) maxX += localDx;
    if (handle.includes('n')) minY += localDy;
    if (handle.includes('s')) maxY += localDy;

    if (minX > maxX) {
      if (handle.includes('w')) minX = maxX;
      else maxX = minX;
    }
    if (minY > maxY) {
      if (handle.includes('n')) minY = maxY;
      else maxY = minY;
    }

    const nextBoxW = maxX - minX;
    const nextBoxH = maxY - minY;
    const pts =
      initial.points && initial.points.length >= 2
        ? initial.points
        : [
            { x: 0, y: 0 },
            { x: initial.width, y: initial.height },
          ];

    const mapX = (wx: number) => (b.width > 0 ? minX + ((wx - b.minX) / b.width) * nextBoxW : minX);
    const mapY = (wy: number) => (b.height > 0 ? minY + ((wy - b.minY) / b.height) * nextBoxH : minY);

    const worldPts = pts.map((p) => ({
      x: mapX(initial.x + p.x),
      y: mapY(initial.y + p.y),
    }));
    const first = worldPts[0];
    const last = worldPts[worldPts.length - 1];
    const nextPoints = worldPts.map((wp) => ({
      x: wp.x - first.x,
      y: wp.y - first.y,
    }));

    let nextControlPoint = initial.controlPoint ?? null;
    if (initial.controlPoint) {
      const cwx = mapX(initial.x + initial.controlPoint.x);
      const cwy = mapY(initial.y + initial.controlPoint.y);
      nextControlPoint = { x: cwx - first.x, y: cwy - first.y };
    }

    return {
      ...initial,
      x: first.x,
      y: first.y,
      width: last.x - first.x,
      height: last.y - first.y,
      points: nextPoints,
      controlPoint: nextControlPoint,
      version: initial.version + 1,
    };
  }

  let minX = b.minX;
  let minY = b.minY;
  let maxX = b.maxX;
  let maxY = b.maxY;

  if (handle.includes('w')) minX += localDx;
  if (handle.includes('e')) maxX += localDx;
  if (handle.includes('n')) minY += localDy;
  if (handle.includes('s')) maxY += localDy;

  const isText = initial.type === 'text';
  const minW = isText ? 48 : 24;
  const minH = isText ? Math.max(24, Math.ceil((initial.fontSize || 20) * 1.38)) : 24;

  if (maxX - minX < minW) {
    if (handle.includes('w')) minX = maxX - minW;
    else maxX = minX + minW;
  }
  if (maxY - minY < minH) {
    if (handle.includes('n')) minY = maxY - minH;
    else maxY = minY + minH;
  }

  const effectiveLockAspect =
    lockAspectRatio || (isText && options.scaleFontSize && handle.length === 2);

  if (effectiveLockAspect && b.width > 0 && b.height > 0 && handle.length === 2) {
    const rawW = maxX - minX;
    const rawH = maxY - minY;
    const scaleX = rawW / b.width;
    const scaleY = rawH / b.height;
    const minScale = Math.max(minW / b.width, minH / b.height);
    const chosenScale = Math.max(
      minScale,
      Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY
    );
    const targetW = b.width * chosenScale;
    const targetH = b.height * chosenScale;
    if (handle.includes('w')) minX = b.maxX - targetW;
    else maxX = b.minX + targetW;
    if (handle.includes('n')) minY = b.maxY - targetH;
    else maxY = b.minY + targetH;
  }

  let nextWidth = maxX - minX;
  let nextHeight = maxY - minY;
  let nextFontSize = initial.fontSize;
  let nextTextAutoWidth = initial.textAutoWidth;

  // Text-specific handling: scale font proportionally on corner drag; switch to fixed-width reflow on E/W edge drag
  if (isText) {
    const initFont = initial.fontSize || 20;
    if (handle.length === 2 && options.scaleFontSize && b.width > 0) {
      const uniformScale = nextWidth / b.width;
      nextFontSize = Math.max(10, Math.min(180, Math.round(initFont * uniformScale * 10) / 10));
    } else if (handle === 'e' || handle === 'w') {
      nextTextAutoWidth = false;
      if (options.measureTextHeight) {
        nextHeight = Math.max(minH, options.measureTextHeight(nextWidth, initFont));
        maxY = minY + nextHeight;
      }
    } else if ((handle === 'n' || handle === 's') && options.measureTextHeight) {
      const reqH = options.measureTextHeight(nextWidth, initFont);
      if (nextHeight < reqH) {
        nextHeight = reqH;
        if (handle === 'n') minY = maxY - nextHeight;
        else maxY = minY + nextHeight;
      }
    }
  }

  // Rotate center shift back into world space so rotated shapes pivot cleanly around opposite anchor
  const newLocalCx = (minX + maxX) / 2;
  const newLocalCy = (minY + maxY) / 2;
  const shiftLocalX = newLocalCx - b.centerX;
  const shiftLocalY = newLocalCy - b.centerY;
  const cosPos = Math.cos(angle);
  const sinPos = Math.sin(angle);
  const shiftWorldX = angle !== 0 ? shiftLocalX * cosPos - shiftLocalY * sinPos : shiftLocalX;
  const shiftWorldY = angle !== 0 ? shiftLocalX * sinPos + shiftLocalY * cosPos : shiftLocalY;
  const finalX = b.centerX + shiftWorldX - nextWidth / 2;
  const finalY = b.centerY + shiftWorldY - nextHeight / 2;

  // Scale relative points for freedraw
  let nextPoints = initial.points;
  if (initial.points && initial.points.length > 0 && b.width > 0 && b.height > 0) {
    const sx = nextWidth / b.width;
    const sy = nextHeight / b.height;
    nextPoints = initial.points.map((p) => ({ x: p.x * sx, y: p.y * sy }));
  }

  return {
    ...initial,
    x: finalX,
    y: finalY,
    width: nextWidth,
    height: nextHeight,
    fontSize: nextFontSize,
    textAutoWidth: nextTextAutoWidth,
    points: nextPoints,
    version: initial.version + 1,
  };
}

/**
 * Proportionally resizes all selected elements together around the opposite group anchor.
 */
export function applyResizeToSelectionGroup(
  elements: ExcalidrawElement[],
  initialElements: Map<string, ExcalidrawElement>,
  initialGroupBounds: BoundsRect,
  handle: Exclude<ResizeHandle, 'rotate'>,
  dx: number,
  dy: number,
  lockAspectRatio = false
): ExcalidrawElement[] {
  let minX = initialGroupBounds.minX;
  let minY = initialGroupBounds.minY;
  let maxX = initialGroupBounds.maxX;
  let maxY = initialGroupBounds.maxY;

  if (handle.includes('w')) minX += dx;
  if (handle.includes('e')) maxX += dx;
  if (handle.includes('n')) minY += dy;
  if (handle.includes('s')) maxY += dy;

  const minGroupSize = 24;
  if (maxX - minX < minGroupSize) {
    if (handle.includes('w')) minX = maxX - minGroupSize;
    else maxX = minX + minGroupSize;
  }
  if (maxY - minY < minGroupSize) {
    if (handle.includes('n')) minY = maxY - minGroupSize;
    else maxY = minY + minGroupSize;
  }

  if (lockAspectRatio && initialGroupBounds.width > 0 && initialGroupBounds.height > 0 && handle.length === 2) {
    const scaleX = (maxX - minX) / initialGroupBounds.width;
    const scaleY = (maxY - minY) / initialGroupBounds.height;
    const minScale = Math.max(minGroupSize / initialGroupBounds.width, minGroupSize / initialGroupBounds.height);
    const chosen = Math.max(
      minScale,
      Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY
    );
    const targetW = initialGroupBounds.width * chosen;
    const targetH = initialGroupBounds.height * chosen;
    if (handle.includes('w')) minX = initialGroupBounds.maxX - targetW;
    else maxX = initialGroupBounds.minX + targetW;
    if (handle.includes('n')) minY = initialGroupBounds.maxY - targetH;
    else maxY = initialGroupBounds.minY + targetH;
  }

  const nextW = maxX - minX;
  const nextH = maxY - minY;
  const sx = initialGroupBounds.width > 0 ? nextW / initialGroupBounds.width : 1;
  const sy = initialGroupBounds.height > 0 ? nextH / initialGroupBounds.height : 1;

  const mapX = (wx: number) =>
    initialGroupBounds.width > 0
      ? minX + ((wx - initialGroupBounds.minX) / initialGroupBounds.width) * nextW
      : minX + (wx - initialGroupBounds.minX);
  const mapY = (wy: number) =>
    initialGroupBounds.height > 0
      ? minY + ((wy - initialGroupBounds.minY) / initialGroupBounds.height) * nextH
      : minY + (wy - initialGroupBounds.minY);

  return elements.map((el) => {
    const init = initialElements.get(el.id);
    if (!init || init.locked) return el;

    if (init.type === 'arrow' || init.type === 'line' || init.type === 'freedraw') {
      const pts =
        init.points && init.points.length >= 2
          ? init.points
          : [
              { x: 0, y: 0 },
              { x: init.width, y: init.height },
            ];
      const worldPts = pts.map((p) => ({
        x: mapX(init.x + p.x),
        y: mapY(init.y + p.y),
      }));
      const first = worldPts[0];
      const last = worldPts[worldPts.length - 1];
      let nextWVal = last.x - first.x;
      let nextHVal = last.y - first.y;
      if (init.type === 'freedraw') {
        const xs = worldPts.map((p) => p.x);
        const ys = worldPts.map((p) => p.y);
        nextWVal = Math.max(8, Math.max(...xs) - Math.min(...xs));
        nextHVal = Math.max(8, Math.max(...ys) - Math.min(...ys));
      }
      return {
        ...init,
        x: first.x,
        y: first.y,
        width: nextWVal,
        height: nextHVal,
        points: worldPts.map((wp) => ({ x: wp.x - first.x, y: wp.y - first.y })),
        controlPoint: init.controlPoint
          ? {
              x: mapX(init.x + init.controlPoint.x) - first.x,
              y: mapY(init.y + init.controlPoint.y) - first.y,
            }
          : null,
        version: init.version + 1,
      };
    }

    const eb = getNormalizedBounds(init);
    const elW = Math.max(16, eb.width * sx);
    const elH = Math.max(16, eb.height * sy);
    const newCx = mapX(eb.centerX);
    const newCy = mapY(eb.centerY);
    const fontScale = Math.sqrt(Math.max(0.05, sx * sy));
    const nextFont =
      init.type === 'text' && handle.length === 2
        ? Math.max(10, Math.min(180, Math.round((init.fontSize || 20) * fontScale * 10) / 10))
        : init.fontSize;

    return {
      ...init,
      x: newCx - elW / 2,
      y: newCy - elH / 2,
      width: elW,
      height: elH,
      fontSize: nextFont,
      version: init.version + 1,
    };
  });
}

/**
 * Computes rotation angle (radians) from element center to pointer, optionally snapping to 15° increments.
 */
export function computeRotationAngle(center: Point, worldPoint: Point, snap15Deg = false): number {
  let angle = Math.atan2(worldPoint.y - center.y, worldPoint.x - center.x) + Math.PI / 2;
  if (snap15Deg) {
    const step = Math.PI / 12; // 15 degrees
    angle = Math.round(angle / step) * step;
  }
  return angle;
}

/**
 * Returns IDs of all non-deleted, non-locked elements intersecting a rubber-band marquee rectangle.
 */
export function getMarqueeSelectedIds(
  elements: ExcalidrawElement[],
  marqueeStart: Point,
  marqueeEnd: Point
): string[] {
  const mMinX = Math.min(marqueeStart.x, marqueeEnd.x);
  const mMaxX = Math.max(marqueeStart.x, marqueeEnd.x);
  const mMinY = Math.min(marqueeStart.y, marqueeEnd.y);
  const mMaxY = Math.max(marqueeStart.y, marqueeEnd.y);

  return elements
    .filter((el) => {
      if (el.isDeleted || el.locked) return false;
      const b = getNormalizedBounds(el);
      return b.minX <= mMaxX && b.maxX >= mMinX && b.minY <= mMaxY && b.maxY >= mMinY;
    })
    .map((el) => el.id);
}

/**
 * Computes crisp alignment snap offsets & magenta guide lines against neighboring shapes.
 */
export function computeSmartSnapGuides(
  movingBounds: BoundsRect,
  otherElements: ExcalidrawElement[],
  threshold = 6
): { snapDx: number; snapDy: number; guides: SnapGuide[] } {
  let bestDx = 0;
  let bestDistX = threshold + 1;
  let bestGuideX: SnapGuide | null = null;

  let bestDy = 0;
  let bestDistY = threshold + 1;
  let bestGuideY: SnapGuide | null = null;

  const movingXs = [movingBounds.minX, movingBounds.centerX, movingBounds.maxX];
  const movingYs = [movingBounds.minY, movingBounds.centerY, movingBounds.maxY];

  for (const other of otherElements) {
    if (other.isDeleted || other.type === 'arrow' || other.type === 'line' || other.type === 'freedraw') {
      continue;
    }
    const ob = getNormalizedBounds(other);
    const otherXs = [ob.minX, ob.centerX, ob.maxX];
    const otherYs = [ob.minY, ob.centerY, ob.maxY];

    for (const mx of movingXs) {
      for (const ox of otherXs) {
        const dist = Math.abs(ox - mx);
        if (dist <= threshold && dist < bestDistX) {
          bestDistX = dist;
          bestDx = ox - mx;
          bestGuideX = {
            orientation: 'vertical',
            position: ox,
            start: Math.min(movingBounds.minY, ob.minY) - 20,
            end: Math.max(movingBounds.maxY, ob.maxY) + 20,
          };
        }
      }
    }

    for (const my of movingYs) {
      for (const oy of otherYs) {
        const dist = Math.abs(oy - my);
        if (dist <= threshold && dist < bestDistY) {
          bestDistY = dist;
          bestDy = oy - my;
          bestGuideY = {
            orientation: 'horizontal',
            position: oy,
            start: Math.min(movingBounds.minX, ob.minX) - 20,
            end: Math.max(movingBounds.maxX, ob.maxX) + 20,
          };
        }
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (bestGuideX) guides.push(bestGuideX);
  if (bestGuideY) guides.push(bestGuideY);

  return { snapDx: bestDx, snapDy: bestDy, guides };
}

/**
 * Finds the nearest bindable shape to a pointer coordinate for Excalidraw arrow binding.
 */
export function findNearestBindableShape(
  worldPoint: Point,
  elements: ExcalidrawElement[],
  excludeIds: string[] = [],
  margin = 16
): ExcalidrawElement | null {
  let best: ExcalidrawElement | null = null;
  let bestArea = Infinity;
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (
      el.isDeleted ||
      excludeIds.includes(el.id) ||
      el.type === 'arrow' ||
      el.type === 'line' ||
      el.type === 'freedraw' ||
      el.type === 'frame' ||
      el.shapeVariant === 'vpc-boundary' ||
      el.shapeVariant === 'swimlane' ||
      el.shapeVariant === 'figure-container'
    ) {
      continue;
    }
    const b = getNormalizedBounds(el);
    if (
      worldPoint.x >= b.minX - margin &&
      worldPoint.x <= b.maxX + margin &&
      worldPoint.y >= b.minY - margin &&
      worldPoint.y <= b.maxY + margin
    ) {
      const area = Math.max(1, b.width * b.height);
      if (area < bestArea) {
        bestArea = area;
        best = el;
      }
    }
  }
  return best;
}

/**
 * Computes the optimal anchor point on a shape's perimeter facing another point.
 */
export function getShapeAnchorPoint(shape: ExcalidrawElement, targetPoint: Point, gap = 6): Point {
  const b = getNormalizedBounds(shape);
  const dx = targetPoint.x - b.centerX;
  const dy = targetPoint.y - b.centerY;

  if (dx === 0 && dy === 0) {
    return { x: b.maxX + gap, y: b.centerY };
  }

  const hw = b.width / 2 + gap;
  const hh = b.height / 2 + gap;

  if (shape.type === 'ellipse') {
    const angle = Math.atan2(dy, dx);
    return {
      x: b.centerX + hw * Math.cos(angle),
      y: b.centerY + hh * Math.sin(angle),
    };
  }

  // Rectangle / diamond / sticky perimeter intersection
  const scaleX = Math.abs(dx) > 0.001 ? hw / Math.abs(dx) : Infinity;
  const scaleY = Math.abs(dy) > 0.001 ? hh / Math.abs(dy) : Infinity;
  const scale = Math.min(scaleX, scaleY);
  return {
    x: b.centerX + dx * scale,
    y: b.centerY + dy * scale,
  };
}

function resolveBoundAnchorPoint(
  shape: ExcalidrawElement,
  fallbackTargetPoint: Point,
  binding?: ArrowBinding | null,
  oppositeShape?: ExcalidrawElement | null
): Point {
  const gap = binding?.gap ?? 6;
  const colY =
    binding?.columnName && (shape.shapeVariant === 'erd-table' || shape.type === 'table')
      ? getErdTableRowCenterY(shape, binding.columnName)
      : null;

  if (colY !== null) {
    const b = getNormalizedBounds(shape);
    if (oppositeShape) {
      const ob = getNormalizedBounds(oppositeShape);
      if (ob.centerX >= b.centerX) {
        return { x: b.maxX + gap, y: Math.round(colY) };
      }
      return { x: b.minX - gap, y: Math.round(colY) };
    }
    if (binding?.port === 'left') return { x: b.minX - gap, y: Math.round(colY) };
    if (binding?.port === 'right') return { x: b.maxX + gap, y: Math.round(colY) };
    return fallbackTargetPoint.x >= b.centerX
      ? { x: b.maxX + gap, y: Math.round(colY) }
      : { x: b.minX - gap, y: Math.round(colY) };
  }

  if (binding?.port && binding.port !== 'center') {
    const b = getNormalizedBounds(shape);
    switch (binding.port) {
      case 'top':
        return { x: b.centerX, y: b.minY - gap };
      case 'right':
        return { x: b.maxX + gap, y: b.centerY };
      case 'bottom':
        return { x: b.centerX, y: b.maxY + gap };
      case 'left':
        return { x: b.minX - gap, y: b.centerY };
    }
  }
  return getShapeAnchorPoint(shape, fallbackTargetPoint, gap);
}

/**
 * Automatically recalculates start/end points of any arrows bound to moved or resized shapes,
 * while preserving explicit port anchors, intermediate polyline points, and curved control bends.
 * Dynamically computes obstacle-avoiding orthogonal elbow routes and parallel lane offsets.
 */
export function recomputeBoundArrows(
  elements: ExcalidrawElement[],
  changedIds: Set<string>,
  options?: {
    obstacles?: ExcalidrawElement[];
  }
): ExcalidrawElement[] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const obstacles = options?.obstacles ?? elements;

  return elements.map((el) => {
    if (el.isDeleted || (el.type !== 'arrow' && el.type !== 'line')) return el;
    const startBoundId = el.startBinding?.elementId;
    const endBoundId = el.endBinding?.elementId;
    if (
      (!startBoundId || !changedIds.has(startBoundId)) &&
      (!endBoundId || !changedIds.has(endBoundId))
    ) {
      return el;
    }

    const pts = el.points && el.points.length >= 2 ? el.points : [{ x: 0, y: 0 }, { x: el.width, y: el.height }];
    const oldStart = { x: el.x + pts[0].x, y: el.y + pts[0].y };
    const oldEnd = { x: el.x + pts[pts.length - 1].x, y: el.y + pts[pts.length - 1].y };
    let startPt = { ...oldStart };
    let endPt = { ...oldEnd };

    const startTarget = startBoundId ? byId.get(startBoundId) : undefined;
    const endTarget = endBoundId ? byId.get(endBoundId) : undefined;

    const endCenter = endTarget
      ? { x: getNormalizedBounds(endTarget).centerX, y: getNormalizedBounds(endTarget).centerY }
      : endPt;
    const startCenter = startTarget
      ? { x: getNormalizedBounds(startTarget).centerX, y: getNormalizedBounds(startTarget).centerY }
      : startPt;

    let nextStartBinding = el.startBinding;
    let nextEndBinding = el.endBinding;

    if (startTarget && !startTarget.isDeleted) {
      startPt = resolveBoundAnchorPoint(startTarget, endCenter, el.startBinding, endTarget);
      if (el.startBinding?.columnName && endTarget) {
        const nextPort = getNormalizedBounds(endTarget).centerX >= getNormalizedBounds(startTarget).centerX ? 'right' : 'left';
        nextStartBinding = { ...el.startBinding, port: nextPort };
      }
    }
    if (endTarget && !endTarget.isDeleted) {
      endPt = resolveBoundAnchorPoint(endTarget, startCenter, el.endBinding, startTarget);
      if (el.endBinding?.columnName && startTarget) {
        const nextPort = getNormalizedBounds(startTarget).centerX >= getNormalizedBounds(endTarget).centerX ? 'right' : 'left';
        nextEndBinding = { ...el.endBinding, port: nextPort };
      }
    }

    const dStartX = startPt.x - oldStart.x;
    const dStartY = startPt.y - oldStart.y;
    const dEndX = endPt.x - oldEnd.x;
    const dEndY = endPt.y - oldEnd.y;

    const laneOffset = computeParallelLaneOffset(el, elements);

    let nextPoints: Point[];
    let nextControlPoint = el.controlPoint;

    if (el.arrowRouting === 'elbow') {
      const tempArrow: ExcalidrawElement = {
        ...el,
        x: startPt.x,
        y: startPt.y,
        width: endPt.x - startPt.x,
        height: endPt.y - startPt.y,
        points: [{ x: 0, y: 0 }, { x: endPt.x - startPt.x, y: endPt.y - startPt.y }],
      };
      const geom = computeConnectorGeometry(tempArrow, obstacles, laneOffset);
      nextPoints = geom.elbowPoints.map((p) => ({
        x: p.x - startPt.x,
        y: p.y - startPt.y,
      }));
    } else if (pts.length <= 2) {
      nextPoints = [
        { x: 0, y: 0 },
        { x: endPt.x - startPt.x, y: endPt.y - startPt.y },
      ];
      if (el.arrowRouting === 'curved' && !el.controlPoint) {
        const tempArrow: ExcalidrawElement = {
          ...el,
          x: startPt.x,
          y: startPt.y,
          width: endPt.x - startPt.x,
          height: endPt.y - startPt.y,
          points: nextPoints,
        };
        const geom = computeConnectorGeometry(tempArrow, obstacles, laneOffset);
        nextControlPoint = {
          x: geom.control.x - startPt.x,
          y: geom.control.y - startPt.y,
        };
      }
    } else {
      nextPoints = pts.map((p, idx) => {
        if (idx === 0) return { x: 0, y: 0 };
        if (idx === pts.length - 1) return { x: endPt.x - startPt.x, y: endPt.y - startPt.y };
        const t = idx / (pts.length - 1);
        const wx = el.x + p.x + dStartX * (1 - t) + dEndX * t;
        const wy = el.y + p.y + dStartY * (1 - t) + dEndY * t;
        return { x: wx - startPt.x, y: wy - startPt.y };
      });
    }

    if (el.controlPoint) {
      const midDeltaX = (dStartX + dEndX) / 2;
      const midDeltaY = (dStartY + dEndY) / 2;
      const oldControlWorldX = el.x + el.controlPoint.x;
      const oldControlWorldY = el.y + el.controlPoint.y;
      nextControlPoint = {
        x: oldControlWorldX + midDeltaX - startPt.x,
        y: oldControlWorldY + midDeltaY - startPt.y,
      };
    }

    return {
      ...el,
      x: startPt.x,
      y: startPt.y,
      width: endPt.x - startPt.x,
      height: endPt.y - startPt.y,
      points: nextPoints,
      controlPoint: nextControlPoint,
      startBinding: nextStartBinding,
      endBinding: nextEndBinding,
      version: el.version + 1,
    };
  });
}

/**
 * Aligns multiple selected elements along an edge or center axis.
 */
export function alignSelectedElements(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
): ExcalidrawElement[] {
  const bounds = getSelectionBounds(elements, selectedIds);
  if (!bounds || selectedIds.length < 2) return elements;
  const idSet = new Set(selectedIds);

  const aligned = elements.map((el) => {
    if (!idSet.has(el.id) || el.locked) return el;
    const b = getNormalizedBounds(el);
    let nx = el.x;
    let ny = el.y;

    switch (alignment) {
      case 'left':
        nx += bounds.minX - b.minX;
        break;
      case 'center':
        nx += bounds.centerX - b.centerX;
        break;
      case 'right':
        nx += bounds.maxX - b.maxX;
        break;
      case 'top':
        ny += bounds.minY - b.minY;
        break;
      case 'middle':
        ny += bounds.centerY - b.centerY;
        break;
      case 'bottom':
        ny += bounds.maxY - b.maxY;
        break;
    }
    return { ...el, x: nx, y: ny, version: el.version + 1 };
  });

  return recomputeBoundArrows(aligned, idSet);
}

/**
 * Distributes 3+ selected elements evenly along the horizontal or vertical axis.
 */
export function distributeSelectedElements(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  axis: 'horizontal' | 'vertical'
): ExcalidrawElement[] {
  const idSet = new Set(selectedIds);
  const targets = elements
    .filter((el) => !el.isDeleted && !el.locked && idSet.has(el.id))
    .map((el) => ({ el, b: getNormalizedBounds(el) }));
  if (targets.length < 3) return elements;

  if (axis === 'horizontal') {
    targets.sort((a, b) => a.b.minX - b.b.minX);
    const totalWidths = targets.reduce((sum, t) => sum + t.b.width, 0);
    const span = targets[targets.length - 1].b.maxX - targets[0].b.minX;
    const gap = (span - totalWidths) / (targets.length - 1);
    let cursor = targets[0].b.minX;
    const deltaMap = new Map<string, number>();
    for (const item of targets) {
      deltaMap.set(item.el.id, cursor - item.b.minX);
      cursor += item.b.width + gap;
    }
    const updated = elements.map((el) => {
      const dx = deltaMap.get(el.id);
      if (dx === undefined) return el;
      return { ...el, x: el.x + dx, version: el.version + 1 };
    });
    return recomputeBoundArrows(updated, idSet);
  }

  targets.sort((a, b) => a.b.minY - b.b.minY);
  const totalHeights = targets.reduce((sum, t) => sum + t.b.height, 0);
  const span = targets[targets.length - 1].b.maxY - targets[0].b.minY;
  const gap = (span - totalHeights) / (targets.length - 1);
  let cursor = targets[0].b.minY;
  const deltaMap = new Map<string, number>();
  for (const item of targets) {
    deltaMap.set(item.el.id, cursor - item.b.minY);
    cursor += item.b.height + gap;
  }
  const updated = elements.map((el) => {
    const dy = deltaMap.get(el.id);
    if (dy === undefined) return el;
    return { ...el, y: el.y + dy, version: el.version + 1 };
  });
  return recomputeBoundArrows(updated, idSet);
}

/**
 * Organizes selected elements into a clean, evenly-spaced studio layout grid.
 */
export function tidyElementsInGrid(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  gap = 28
): ExcalidrawElement[] {
  const idSet = new Set(selectedIds);
  const targets = elements
    .filter((el) => !el.isDeleted && !el.locked && idSet.has(el.id))
    .map((el) => ({ el, b: getNormalizedBounds(el) }));
  if (targets.length < 2) return elements;

  targets.sort((a, b) => (Math.abs(a.b.minY - b.b.minY) > 40 ? a.b.minY - b.b.minY : a.b.minX - b.b.minX));
  const originX = Math.min(...targets.map((t) => t.b.minX));
  const originY = Math.min(...targets.map((t) => t.b.minY));
  const cols = Math.ceil(Math.sqrt(targets.length));
  const cellW = Math.max(...targets.map((t) => t.b.width)) + gap;
  const cellH = Math.max(...targets.map((t) => t.b.height)) + gap;

  const posMap = new Map<string, { dx: number; dy: number }>();
  targets.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const tx = originX + col * cellW;
    const ty = originY + row * cellH;
    posMap.set(item.el.id, { dx: tx - item.b.minX, dy: ty - item.b.minY });
  });

  const updated = elements.map((el) => {
    const delta = posMap.get(el.id);
    if (!delta) return el;
    return { ...el, x: el.x + delta.dx, y: el.y + delta.dy, version: el.version + 1 };
  });

  return recomputeBoundArrows(updated, idSet);
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  return null;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h / 6, s, l };
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

/**
 * Bidirectional luminance-aware color adaptation for Velum Light (#fbfbf9) and Obsidian Dark (#0f1115).
 */
export function adaptColorForTheme(
  color: string,
  theme: 'light' | 'dark',
  role?: 'stroke' | 'fill'
): string {
  if (!color || color === 'transparent') return color;
  const lower = color.trim().toLowerCase();

  const lightFillOnly: Record<string, string> = {
    '#ffffff': '#171a21',
    '#fafbfe': '#171a21',
    '#fcfbf9': '#171a21',
    '#f7f7f5': '#1b1d24',
    '#f8fafc': '#181c24',
    '#f7f8fa': '#181c24',
    '#f6f7f9': '#1a1d24',
    '#f9fafb': '#1c2029',
    '#f3f4f6': '#20242e',
    // Velum Studio Light Surface Fills -> Deep Obsidian Tints (NEVER apply to stroke/text!)
    '#dbe7ff': '#192a4d',
    '#ebf0ff': '#172240',
    '#edf3ff': '#17233b',
    '#d7f4e6': '#133126',
    '#e6f7f0': '#102b23',
    '#e8f6f0': '#102b22',
    '#ebf7ef': '#14291d',
    '#e6f7f6': '#112a2c',
    '#e6f6f5': '#102a29',
    '#f2f9e8': '#1e2b14',
    '#f1edff': '#221a3d',
    '#f3edff': '#26183b',
    '#eef2ff': '#1e2038',
    '#fef1d6': '#352712',
    '#fff4df': '#332512',
    '#fef7e6': '#302412',
    '#fdf6e3': '#2e2412',
    '#fef9c3': '#302a14',
    '#fef08a': '#3b3318',
    '#fff1eb': '#331d14',
    '#fff1ee': '#331920',
    '#fff7ed': '#2e1d14',
    '#eaece8': '#222630',
    '#fce1e1': '#3d1c22',
    '#f1f3f5': '#222630',
    '#eaf0ff': '#1a2847',
    '#e5dbff': '#2b254f',
    '#d0ebff': '#17344a',
    '#d3f9d8': '#173b26',
    '#dff5ea': '#163a2a',
    '#fff3bf': '#3b2e13',
    '#fef3d6': '#352712',
    '#ffc9c9': '#441e23',
    '#fde2e2': '#3d1c22',
    '#ffd8a8': '#422a14',
  };

  const lightToDarkMap: Record<string, string> = {
    '#14171a': '#f1f3f6',
    '#1e1e1e': '#f1f3f5',
    '#000000': '#f8f9fa',
    '#0b0f19': '#f4f6fb',
    '#1c1917': '#fafaf9',
    '#0d1612': '#f1f5f3',
    '#090b0f': '#f9fafb',
    '#111827': '#e5e7eb',
    '#1f2937': '#d1d5db',
    '#334155': '#94a3b8',
    '#374151': '#9ca3af',
    '#57534e': '#a8a29e',
    '#3f5349': '#86a395',
    // Workshop & Banner Dark Text Inks -> High-Contrast Light Pastel Inks
    '#312e81': '#e0e7ff',
    '#1e1b4b': '#e0e7ff',
    '#4f46e5': '#a5b4fc',
    '#422006': '#fef9c3',
    '#064e3b': '#d1fae5',
    '#881337': '#ffe4e6',
    '#0c4a6e': '#e0f2fe',
    '#4c1d95': '#ede9fe',
    '#7c2d12': '#ffedd5',
    // Velum Studio Accent Inks -> Luminous High-Contrast Dark Mode Strokes
    '#1d5bff': '#78a2ff',
    '#254edb': '#6e91ff',
    '#1e40af': '#60a5fa',
    '#168052': '#45cf8e',
    '#0d7a52': '#34d399',
    '#0b6e4f': '#34d399',
    '#166534': '#4ade80',
    '#0f766e': '#2dd4bf',
    '#3f6212': '#a3e635',
    '#5034d4': '#a78bfa',
    '#6d28d9': '#c084fc',
    '#c97a16': '#f2b24e',
    '#c26b13': '#f59e0b',
    '#b45309': '#fbbf24',
    '#9a3412': '#fb923c',
    '#a16207': '#facc15',
    '#0c7792': '#46c4e0',
    '#d13b3b': '#f47171',
    '#d1341b': '#fb7185',
    '#6965db': '#8f8bff',
  };

  // Intentional subtle card/zone hairline borders: preserve in Light Mode, map to crisp slate hairlines in Dark Mode
  const hairlineBorderDarkMap: Record<string, string> = {
    '#e2e8f0': '#2d3548',
    '#e5e7eb': '#29303d',
    '#cbd5e1': '#384459',
    '#d1d5db': '#374151',
    '#bfdbfe': '#2c4a7c',
    '#93c5fd': '#3b6cb7',
    '#a7f3d0': '#1f6f54',
    '#e0e7ff': '#3730a3',
  };

  if (theme === 'dark') {
    if (role === 'stroke' && hairlineBorderDarkMap[lower]) return hairlineBorderDarkMap[lower];
    if (role !== 'stroke' && lightFillOnly[lower]) return lightFillOnly[lower];
    if (lightToDarkMap[lower]) return lightToDarkMap[lower];
    const rgb = parseHexRgb(lower);
    if (!rgb) return color;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    if (role === 'stroke') {
      if (hsl.l < 0.42) {
        const next = hslToRgb(hsl.h, Math.min(hsl.s, 0.35), 0.9 - hsl.l * 0.35);
        return rgbToHex(next.r, next.g, next.b);
      }
      return color;
    }
    if (role === 'fill') {
      if (hsl.l > 0.56) {
        const next = hslToRgb(hsl.h, Math.min(0.45, hsl.s * 0.65), 0.14 + (1 - hsl.l) * 0.14);
        return rgbToHex(next.r, next.g, next.b);
      }
      return color;
    }
    // Legacy fallback when role is omitted
    if (hsl.l < 0.22) {
      const next = hslToRgb(hsl.h, Math.min(hsl.s, 0.35), 0.9 - hsl.l * 0.4);
      return rgbToHex(next.r, next.g, next.b);
    }
    if (hsl.l > 0.84) {
      const next = hslToRgb(hsl.h, Math.min(0.45, hsl.s * 0.65), 0.17);
      return rgbToHex(next.r, next.g, next.b);
    }
    return color;
  }

  // Light mode: preserve intentional hairline borders without darkening them into charcoal
  if (role === 'stroke' && hairlineBorderDarkMap[lower]) {
    return color;
  }

  // Light mode: ensure dark-mode inks remain crisp on light paper (strokes/text only — never invert light surface fills like #f9fafb)
  const darkInkToLightMap: Record<string, string> = {
    '#f4f6fb': '#0b0f19',
    '#fafaf9': '#1c1917',
    '#f1f5f3': '#0d1612',
    '#f9fafb': '#090b0f',
    '#f1f3f6': '#14171a',
    '#f1f3f5': '#1e1e1e',
    '#f8f9fa': '#0b0f19',
    '#f0f6fc': '#0f172a',
  };
  if (role !== 'fill' && darkInkToLightMap[lower]) {
    return darkInkToLightMap[lower];
  }

  // Light mode: preserve light/pastel fills and map dark-mode fills/accents back to light equivalents
  const darkToLightMap: Record<string, string> = {
    '#172240': '#ebf0ff',
    '#102b23': '#e6f7f0',
    '#221a3d': '#f1edff',
    '#112a2c': '#e6f7f6',
    '#332512': '#fff4df',
    '#331d14': '#fff1eb',
    '#302412': '#fef7e6',
    '#17233b': '#edf3ff',
    '#14291d': '#ebf7ef',
    '#302a14': '#fef9c3',
    '#102b22': '#e8f6f0',
    '#102a29': '#e6f6f5',
    '#1e2b14': '#f2f9e8',
    '#26183b': '#f3edff',
    '#2e2412': '#fdf6e3',
    '#181b22': '#ffffff',
    '#20242e': '#f3f4f6',
    '#331920': '#fff1ee',
    '#1c2029': '#f9fafb',
    '#2e1d14': '#fff7ed',
    '#6e91ff': '#254edb',
    '#34d399': '#0d7a52',
    '#a78bfa': '#5034d4',
    '#2dd4bf': '#0f766e',
    '#fb923c': '#9a3412',
    '#fbbf24': '#b45309',
    '#60a5fa': '#1e40af',
    '#4ade80': '#166534',
    '#facc15': '#a16207',
    '#a3e635': '#3f6212',
    '#c084fc': '#6d28d9',
    '#fb7185': '#d1341b',
  };
  if (darkToLightMap[lower]) return darkToLightMap[lower];
  if (role) {
    const rgb = parseHexRgb(lower);
    if (rgb) {
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      // Only invert near-white dark-mode inks (e.g. #ffffff, #f8fafc) — preserve subtle slate/pastel borders!
      if (role === 'stroke' && hsl.l > 0.94 && hsl.s < 0.25) {
        const next = hslToRgb(hsl.h, Math.min(hsl.s, 0.35), 0.14);
        return rgbToHex(next.r, next.g, next.b);
      }
      if (role === 'fill' && hsl.l < 0.28) {
        const next = hslToRgb(hsl.h, Math.min(0.45, hsl.s), 0.93);
        return rgbToHex(next.r, next.g, next.b);
      }
    }
  }
  return color;
}
