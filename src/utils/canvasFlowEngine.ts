/**
 * Velum Flow, Layout, Smart-Paste, Compass & Zero-Backend Offline Share Engine
 * Pure, deterministic, 100% offline algorithms powering Velum's 8 usability pillars.
 */

import {
  ExcalidrawElement,
  HarmonizePaletteId,
  Point,
  SceneDocument,
} from '../types/excalidraw';
import {
  createExcalidrawElement,
  getNormalizedBounds,
} from './excalidrawEngine';
import { recomputeBoundArrows } from './excalidrawGeometry';
import { computeAutoFitTextHeight } from './canvasProEngine';
import { computeRichTextContentSize } from './richTextEngine';

export type SpawnDirection = 'top' | 'right' | 'bottom' | 'left';

const OPPOSITE_PORT: Record<SpawnDirection, SpawnDirection> = {
  top: 'bottom',
  right: 'left',
  bottom: 'top',
  left: 'right',
};

function getAnchorOnBounds(
  b: { minX: number; minY: number; maxX: number; maxY: number; centerX: number; centerY: number },
  side: SpawnDirection
): Point {
  switch (side) {
    case 'top':
      return { x: b.centerX, y: b.minY };
    case 'right':
      return { x: b.maxX, y: b.centerY };
    case 'bottom':
      return { x: b.centerX, y: b.maxY };
    case 'left':
      return { x: b.minX, y: b.centerY };
  }
}

/**
 * Pillar 1: Zero-Tool-Switch 4-way Directional Spawn
 * Spawns a matching styled node in the chosen direction with collision avoidance
 * and links it with a bound curved/straight connector.
 */
export function computeDirectionalSpawn(
  source: ExcalidrawElement,
  direction: SpawnDirection,
  existingElements: ExcalidrawElement[]
): { node: ExcalidrawElement; arrow: ExcalidrawElement } {
  const sb = getNormalizedBounds(source);
  const nodeW = Math.max(132, Math.min(260, Math.round(sb.width)));
  const nodeH = Math.max(58, Math.min(140, Math.round(sb.height)));
  const gap = 84;

  let x = sb.minX;
  let y = sb.minY;
  if (direction === 'right') {
    x = sb.maxX + gap;
    y = sb.centerY - nodeH / 2;
  } else if (direction === 'left') {
    x = sb.minX - gap - nodeW;
    y = sb.centerY - nodeH / 2;
  } else if (direction === 'bottom') {
    x = sb.centerX - nodeW / 2;
    y = sb.maxY + gap;
  } else {
    x = sb.centerX - nodeW / 2;
    y = sb.minY - gap - nodeH;
  }

  // Nudge perpendicularly if another element already occupies the target spot
  const active = existingElements.filter(
    (e) => !e.isDeleted && e.type !== 'frame' && e.type !== 'arrow' && e.type !== 'line'
  );
  const overlaps = (tx: number, ty: number) =>
    active.some((other) => {
      const ob = getNormalizedBounds(other);
      return (
        tx < ob.maxX + 14 &&
        tx + nodeW > ob.minX - 14 &&
        ty < ob.maxY + 14 &&
        ty + nodeH > ob.minY - 14
      );
    });

  let attempts = 0;
  const stepX = direction === 'top' || direction === 'bottom' ? nodeW + 32 : 0;
  const stepY = direction === 'left' || direction === 'right' ? nodeH + 28 : 0;
  while (overlaps(x, y) && attempts < 8) {
    attempts += 1;
    const sign = attempts % 2 === 1 ? 1 : -1;
    const mag = Math.ceil(attempts / 2);
    x += stepX * sign * mag;
    y += stepY * sign * mag;
  }

  const isStickySource = source.type === 'sticky' || source.shapeVariant === 'sticky';
  const nodeType = isStickySource
    ? 'sticky'
    : source.type === 'ellipse' || source.type === 'diamond'
    ? source.type
    : 'rectangle';

  const node = createExcalidrawElement({
    type: nodeType,
    x: Math.round(x),
    y: Math.round(y),
    width: nodeW,
    height: nodeH,
    strokeColor: source.strokeColor,
    backgroundColor: source.backgroundColor,
    fillStyle: source.fillStyle,
    strokeWidth: source.strokeWidth,
    strokeStyle: source.strokeStyle,
    roughness: source.roughness,
    borderRadius: source.borderRadius,
    shadow: source.shadow,
    fontFamily: source.fontFamily,
    fontSize: source.fontSize || 15,
    text: '',
    shapeVariant: isStickySource ? undefined : source.shapeVariant,
    authorName: isStickySource ? source.authorName || source.author : undefined,
    mindmapParentId: source.id,
  });

  const nb = getNormalizedBounds(node);
  const startPt = getAnchorOnBounds(sb, direction);
  const endPt = getAnchorOnBounds(nb, OPPOSITE_PORT[direction]);
  const isOffset =
    (direction === 'left' || direction === 'right')
      ? Math.abs(startPt.y - endPt.y) > 8
      : Math.abs(startPt.x - endPt.x) > 8;

  const arrow = createExcalidrawElement({
    type: 'arrow',
    x: startPt.x,
    y: startPt.y,
    width: endPt.x - startPt.x,
    height: endPt.y - startPt.y,
    points: [
      { x: 0, y: 0 },
      { x: endPt.x - startPt.x, y: endPt.y - startPt.y },
    ],
    strokeColor: source.strokeColor,
    strokeWidth: Math.max(1.75, source.strokeWidth || 2),
    roughness: source.roughness,
    arrowRouting: isOffset ? 'curved' : 'straight',
    endArrowhead: 'arrow',
    startBinding: { elementId: source.id, focus: 0, gap: 6, port: direction },
    endBinding: { elementId: node.id, focus: 0, gap: 6, port: OPPOSITE_PORT[direction] },
  });

  return { node, arrow };
}

/**
 * Pillar 1: Live Auto-Growing Shape Height While Typing
 */
export function computeLiveAutoGrowHeight(el: ExcalidrawElement, draftText: string): number {
  const minH = Math.abs(el.height);
  if (
    el.type !== 'rectangle' &&
    el.type !== 'sticky' &&
    el.type !== 'ellipse' &&
    el.type !== 'diamond' &&
    el.type !== 'text'
  ) {
    return minH;
  }
  const sized = computeRichTextContentSize(draftText, el);
  return Math.max(minH, sized.height);
}

/**
 * Pillar 2: Draggable Corner Radius Calculation (Direct On-Canvas Handle)
 */
export function computeCornerRadiusFromPoint(el: ExcalidrawElement, worldPt: Point): number {
  const b = getNormalizedBounds(el);
  const maxR = Math.max(0, Math.min(48, Math.floor(Math.min(b.width, b.height) / 2)));
  const dx = Math.max(0, worldPt.x - b.minX);
  const dy = Math.max(0, worldPt.y - b.minY);
  // Project along corner diagonal for crisp tactile feel
  const raw = Math.round((dx + dy) / 2 - 4);
  return Math.max(0, Math.min(maxR, raw));
}

export interface UniformSpacingBar {
  index: number;
  x: number;
  y: number;
  length: number;
  gapPx: number;
}

export interface UniformSpacingLayout {
  axis: 'horizontal' | 'vertical';
  orderedIds: string[];
  averageGap: number;
  bars: UniformSpacingBar[];
}

/**
 * Pillar 2: Live Equal-Spacing Bars for 3+ Selected Shapes
 */
export function computeUniformSpacingLayout(
  selectedElements: ExcalidrawElement[]
): UniformSpacingLayout | null {
  const nodes = selectedElements.filter(
    (e) => !e.isDeleted && !e.locked && e.type !== 'arrow' && e.type !== 'line' && e.type !== 'frame'
  );
  if (nodes.length < 3) return null;

  const boundsList = nodes.map((el) => ({ el, b: getNormalizedBounds(el) }));
  const xs = boundsList.map((item) => item.b.centerX);
  const ys = boundsList.map((item) => item.b.centerY);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const axis: 'horizontal' | 'vertical' = spanX >= spanY ? 'horizontal' : 'vertical';

  const sorted = [...boundsList].sort((a, b) =>
    axis === 'horizontal' ? a.b.minX - b.b.minX : a.b.minY - b.b.minY
  );

  const gaps: number[] = [];
  const bars: UniformSpacingBar[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const cur = sorted[i].b;
    const nxt = sorted[i + 1].b;
    if (axis === 'horizontal') {
      const gapPx = Math.round(nxt.minX - cur.maxX);
      gaps.push(gapPx);
      const midX = (cur.maxX + nxt.minX) / 2;
      const topY = Math.min(cur.minY, nxt.minY);
      const botY = Math.max(cur.maxY, nxt.maxY);
      bars.push({
        index: i,
        x: midX,
        y: (topY + botY) / 2,
        length: Math.max(24, Math.min(64, (botY - topY) * 0.55)),
        gapPx,
      });
    } else {
      const gapPx = Math.round(nxt.minY - cur.maxY);
      gaps.push(gapPx);
      const midY = (cur.maxY + nxt.minY) / 2;
      const leftX = Math.min(cur.minX, nxt.minX);
      const rightX = Math.max(cur.maxX, nxt.maxX);
      bars.push({
        index: i,
        x: (leftX + rightX) / 2,
        y: midY,
        length: Math.max(24, Math.min(64, (rightX - leftX) * 0.55)),
        gapPx,
      });
    }
  }

  const averageGap = Math.round(gaps.reduce((sum, g) => sum + g, 0) / gaps.length);
  return {
    axis,
    orderedIds: sorted.map((s) => s.el.id),
    averageGap,
    bars,
  };
}

/**
 * Applies a uniform gap between ordered shapes along an axis and rebinds arrows.
 */
export function applyUniformSpacing(
  allElements: ExcalidrawElement[],
  orderedIds: string[],
  axis: 'horizontal' | 'vertical',
  targetGap: number
): ExcalidrawElement[] {
  if (orderedIds.length < 2) return allElements;
  const clampedGap = Math.max(0, Math.min(360, Math.round(targetGap)));
  const elById = new Map(allElements.map((e) => [e.id, e]));
  const first = elById.get(orderedIds[0]);
  if (!first) return allElements;

  const firstB = getNormalizedBounds(first);
  let cursor = axis === 'horizontal' ? firstB.maxX : firstB.maxY;
  const positions = new Map<string, { x: number; y: number }>();

  for (let i = 1; i < orderedIds.length; i++) {
    const el = elById.get(orderedIds[i]);
    if (!el) continue;
    const b = getNormalizedBounds(el);
    if (axis === 'horizontal') {
      const nextMinX = cursor + clampedGap;
      const dx = nextMinX - b.minX;
      positions.set(el.id, { x: el.x + dx, y: el.y });
      cursor = nextMinX + b.width;
    } else {
      const nextMinY = cursor + clampedGap;
      const dy = nextMinY - b.minY;
      positions.set(el.id, { x: el.x, y: el.y + dy });
      cursor = nextMinY + b.height;
    }
  }

  const moved = allElements.map((el) => {
    const pos = positions.get(el.id);
    if (!pos) return el;
    return { ...el, x: pos.x, y: pos.y, version: el.version + 1 };
  });

  return recomputeBoundArrows(moved, new Set(orderedIds));
}

/**
 * Pillar 3: Off-Canvas Compass Indicator
 * Returns null if ANY visible element intersects the viewport.
 * Otherwise returns edge anchor + direction vector pointing back to the board.
 */
export interface OffCanvasCompassState {
  elementCount: number;
  edge: 'left' | 'right' | 'top' | 'bottom';
  angleDeg: number;
  screenX: number;
  screenY: number;
  targetScrollX: number;
  targetScrollY: number;
}

export function computeOffCanvasCompass(
  elements: ExcalidrawElement[],
  scrollX: number,
  scrollY: number,
  zoom: number,
  viewportWidth: number,
  viewportHeight: number
): OffCanvasCompassState | null {
  const active = elements.filter((e) => !e.isDeleted);
  if (active.length === 0 || viewportWidth <= 0 || viewportHeight <= 0) return null;

  const viewMinX = -scrollX / zoom;
  const viewMinY = -scrollY / zoom;
  const viewMaxX = (viewportWidth - scrollX) / zoom;
  const viewMaxY = (viewportHeight - scrollY) / zoom;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let anyVisible = false;

  for (const el of active) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);

    if (
      b.maxX >= viewMinX + 8 &&
      b.minX <= viewMaxX - 8 &&
      b.maxY >= viewMinY + 8 &&
      b.minY <= viewMaxY - 8
    ) {
      anyVisible = true;
    }
  }

  if (anyVisible) return null;

  const contentCx = (minX + maxX) / 2;
  const contentCy = (minY + maxY) / 2;
  const contentScreenX = contentCx * zoom + scrollX;
  const contentScreenY = contentCy * zoom + scrollY;

  const cx = viewportWidth / 2;
  const cy = viewportHeight / 2;
  const dx = contentScreenX - cx;
  const dy = contentScreenY - cy;
  const angleRad = Math.atan2(dy, dx);
  const angleDeg = (angleRad * 180) / Math.PI;

  const padX = Math.min(110, viewportWidth * 0.28);
  const padTop = viewportWidth < 1280 ? 124 : 84;
  const padBottom = viewportWidth < 640 ? 116 : 78;

  const halfW = Math.max(40, cx - padX);
  const halfH = Math.max(40, Math.min(cy - padTop, viewportHeight - cy - padBottom));

  const tx = Math.abs(dx) > 0.001 ? halfW / Math.abs(dx) : Infinity;
  const ty = Math.abs(dy) > 0.001 ? halfH / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);

  const screenX = Math.max(padX, Math.min(viewportWidth - padX, cx + dx * t));
  const screenY = Math.max(padTop, Math.min(viewportHeight - padBottom, cy + dy * t));

  const edge: 'left' | 'right' | 'top' | 'bottom' =
    tx < ty ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'top' : 'bottom';

  return {
    elementCount: active.length,
    edge,
    angleDeg,
    screenX: Math.round(screenX),
    screenY: Math.round(screenY),
    targetScrollX: Math.round(viewportWidth / 2 - contentCx * zoom),
    targetScrollY: Math.round(viewportHeight / 2 - contentCy * zoom),
  };
}

export type UntangleDensity = 'compact' | 'balanced' | 'airy';
export type UntangleConnectorStyle = 'keep' | 'straight' | 'curved' | 'elbow';
export type DragSwapMode = 'realtime' | 'on-drop' | 'off';

export interface UntangleOptions {
  direction?: 'LR' | 'TB';
  density?: UntangleDensity;
  connectorStyle?: UntangleConnectorStyle;
}

const DENSITY_GAPS: Record<UntangleDensity, { primary: number; secondary: number }> = {
  compact: { primary: 58, secondary: 26 },
  balanced: { primary: 92, secondary: 44 },
  airy: { primary: 136, secondary: 66 },
};

/**
 * Pillar 4: One-Click & Real-Time "Untangle & Tidy" Layered Topological Layout
 * Assigns topological ranks via directed bound arrows, orders ranks by predecessor
 * barycenter to minimize crossings, lays out cleanly with customizable density, and recomputes bound arrows.
 */
export function untangleConnectedGraph(
  allElements: ExcalidrawElement[],
  targetIds: string[] | null,
  directionOrOptions: 'LR' | 'TB' | UntangleOptions = 'LR'
): ExcalidrawElement[] {
  const opts: UntangleOptions =
    typeof directionOrOptions === 'string'
      ? { direction: directionOrOptions }
      : directionOrOptions;
  const direction = opts.direction || 'LR';
  const density = opts.density || 'balanced';
  const connectorStyle = opts.connectorStyle || 'keep';
  const scopeSet = targetIds && targetIds.length > 0 ? new Set(targetIds) : null;
  const nodes = allElements.filter(
    (e) =>
      !e.isDeleted &&
      !e.locked &&
      e.type !== 'arrow' &&
      e.type !== 'line' &&
      e.type !== 'frame' &&
      (!scopeSet || scopeSet.has(e.id))
  );
  if (nodes.length < 2) return allElements;

  const nodeIds = new Set(nodes.map((n) => n.id));
  const adj = new Map<string, string[]>();
  const parents = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const n of nodes) {
    adj.set(n.id, []);
    parents.set(n.id, []);
    inDegree.set(n.id, 0);
  }

  for (const el of allElements) {
    if (el.isDeleted || (el.type !== 'arrow' && el.type !== 'line')) continue;
    const from = el.startBinding?.elementId;
    const to = el.endBinding?.elementId;
    if (from && to && from !== to && nodeIds.has(from) && nodeIds.has(to)) {
      adj.get(from)!.push(to);
      parents.get(to)!.push(from);
      inDegree.set(to, (inDegree.get(to) || 0) + 1);
    }
  }

  // Kahn's topological layering with cycle protection
  const rank = new Map<string, number>();
  const queue: string[] = [];
  const remainingIn = new Map(inDegree);
  for (const n of nodes) {
    if ((remainingIn.get(n.id) || 0) === 0) {
      queue.push(n.id);
      rank.set(n.id, 0);
    }
  }

  const visited = new Set<string>();
  while (queue.length > 0) {
    const u = queue.shift()!;
    visited.add(u);
    const uRank = rank.get(u) || 0;
    for (const v of adj.get(u) || []) {
      rank.set(v, Math.max(rank.get(v) || 0, uRank + 1));
      const nextDeg = (remainingIn.get(v) || 1) - 1;
      remainingIn.set(v, nextDeg);
      if (nextDeg <= 0 && !visited.has(v)) {
        queue.push(v);
      }
    }
  }

  // Handle cycles or disconnected nodes gracefully
  for (const n of nodes) {
    if (!rank.has(n.id)) {
      rank.set(n.id, 0);
    }
  }

  // If no arrows exist at all, distribute into a balanced grid
  const hasEdges = Array.from(adj.values()).some((list) => list.length > 0);
  const layers = new Map<number, ExcalidrawElement[]>();
  if (!hasEdges) {
    const cols = Math.ceil(Math.sqrt(nodes.length));
    const sorted = [...nodes].sort((a, b) => a.y - b.y || a.x - b.x);
    sorted.forEach((n, idx) => {
      const layerIdx = direction === 'LR' ? idx % cols : Math.floor(idx / cols);
      if (!layers.has(layerIdx)) layers.set(layerIdx, []);
      layers.get(layerIdx)!.push(n);
    });
  } else {
    for (const n of nodes) {
      const r = rank.get(n.id) || 0;
      if (!layers.has(r)) layers.set(r, []);
      layers.get(r)!.push(n);
    }
  }

  // Order nodes inside each rank by barycenter of parents to minimize crossings
  const sortedLayerKeys = [...layers.keys()].sort((a, b) => a - b);
  const posInLayer = new Map<string, number>();

  for (const r of sortedLayerKeys) {
    const layer = layers.get(r)!;
    if (r === 0) {
      layer.sort((a, b) => (direction === 'LR' ? a.y - b.y : a.x - b.x));
    } else {
      layer.sort((a, b) => {
        const pa = parents.get(a.id) || [];
        const pb = parents.get(b.id) || [];
        const avgA =
          pa.length > 0
            ? pa.reduce((s, id) => s + (posInLayer.get(id) ?? 0), 0) / pa.length
            : Number.MAX_SAFE_INTEGER;
        const avgB =
          pb.length > 0
            ? pb.reduce((s, id) => s + (posInLayer.get(id) ?? 0), 0) / pb.length
            : Number.MAX_SAFE_INTEGER;
        return avgA - avgB;
      });
    }
    layer.forEach((n, idx) => posInLayer.set(n.id, idx));
  }

  // Anchor layout around original bounding center
  const origBounds = nodes.map((n) => getNormalizedBounds(n));
  const anchorMinX = Math.min(...origBounds.map((b) => b.minX));
  const anchorMinY = Math.min(...origBounds.map((b) => b.minY));

  const { primary: primaryGap, secondary: secondaryGap } = DENSITY_GAPS[density];
  const newCoords = new Map<string, { x: number; y: number }>();

  if (direction === 'LR') {
    let cursorX = anchorMinX;
    for (const r of sortedLayerKeys) {
      const layer = layers.get(r)!;
      const colWidth = Math.max(...layer.map((n) => Math.abs(n.width)));
      const totalH =
        layer.reduce((sum, n) => sum + Math.abs(n.height), 0) +
        secondaryGap * Math.max(0, layer.length - 1);
      let cursorY = anchorMinY + Math.max(0, (320 - totalH) / 2);
      for (const n of layer) {
        const w = Math.abs(n.width);
        const h = Math.abs(n.height);
        newCoords.set(n.id, {
          x: Math.round(cursorX + (colWidth - w) / 2),
          y: Math.round(cursorY),
        });
        cursorY += h + secondaryGap;
      }
      cursorX += colWidth + primaryGap;
    }
  } else {
    let cursorY = anchorMinY;
    for (const r of sortedLayerKeys) {
      const layer = layers.get(r)!;
      const rowHeight = Math.max(...layer.map((n) => Math.abs(n.height)));
      const totalW =
        layer.reduce((sum, n) => sum + Math.abs(n.width), 0) +
        secondaryGap * Math.max(0, layer.length - 1);
      let cursorX = anchorMinX + Math.max(0, (480 - totalW) / 2);
      for (const n of layer) {
        const w = Math.abs(n.width);
        const h = Math.abs(n.height);
        newCoords.set(n.id, {
          x: Math.round(cursorX),
          y: Math.round(cursorY + (rowHeight - h) / 2),
        });
        cursorX += w + secondaryGap;
      }
      cursorY += rowHeight + primaryGap;
    }
  }

  const repositioned = allElements.map((el) => {
    const next = newCoords.get(el.id);
    if (!next) return el;
    return { ...el, x: next.x, y: next.y, version: el.version + 1 };
  });

  // Recompute arrows and apply optional connector routing polish
  return recomputeBoundArrows(repositioned, nodeIds).map((el) => {
    if (
      !el.isDeleted &&
      (el.type === 'arrow' || el.type === 'line') &&
      el.startBinding &&
      el.endBinding &&
      nodeIds.has(el.startBinding.elementId) &&
      nodeIds.has(el.endBinding.elementId)
    ) {
      return {
        ...el,
        controlPoint: null,
        arrowRouting: connectorStyle === 'keep' ? el.arrowRouting : connectorStyle,
        version: el.version + 1,
      };
    }
    return el;
  });
}

/**
 * Pillar 4: One-Click "Harmonize Board Palette"
 * Reskins a chaotic board into a cohesive editorial palette while preserving semantic hierarchy.
 */
export interface HarmonizePaletteSpec {
  id: HarmonizePaletteId;
  label: string;
  swatches: [string, string, string];
  light: {
    ink: string;
    connector: string;
    frameStroke: string;
    nodes: Array<{ stroke: string; fill: string }>;
    sticky: { stroke: string; fill: string };
  };
  dark: {
    ink: string;
    connector: string;
    frameStroke: string;
    nodes: Array<{ stroke: string; fill: string }>;
    sticky: { stroke: string; fill: string };
  };
}

export const HARMONIZE_PALETTES: HarmonizePaletteSpec[] = [
  {
    id: 'cobalt',
    label: 'Studio Cobalt',
    swatches: ['#254edb', '#0d7a52', '#c26b13'],
    light: {
      ink: '#0b0f19',
      connector: '#334155',
      frameStroke: '#94a3b8',
      nodes: [
        { stroke: '#254edb', fill: '#ebf0ff' },
        { stroke: '#0d7a52', fill: '#e6f7f0' },
        { stroke: '#5034d4', fill: '#f1edff' },
        { stroke: '#0f766e', fill: '#e6f7f6' },
      ],
      sticky: { stroke: '#c26b13', fill: '#fff4df' },
    },
    dark: {
      ink: '#f4f6fb',
      connector: '#94a3b8',
      frameStroke: '#475569',
      nodes: [
        { stroke: '#6e91ff', fill: '#172240' },
        { stroke: '#34d399', fill: '#102b23' },
        { stroke: '#a78bfa', fill: '#221a3d' },
        { stroke: '#2dd4bf', fill: '#112a2c' },
      ],
      sticky: { stroke: '#f59e0b', fill: '#332512' },
    },
  },
  {
    id: 'terracotta',
    label: 'Warm Terracotta',
    swatches: ['#b45309', '#9a3412', '#1d4ed8'],
    light: {
      ink: '#1c1917',
      connector: '#57534e',
      frameStroke: '#a8a29e',
      nodes: [
        { stroke: '#9a3412', fill: '#fff1eb' },
        { stroke: '#b45309', fill: '#fef7e6' },
        { stroke: '#1e40af', fill: '#edf3ff' },
        { stroke: '#166534', fill: '#ebf7ef' },
      ],
      sticky: { stroke: '#a16207', fill: '#fef9c3' },
    },
    dark: {
      ink: '#fafaf9',
      connector: '#a8a29e',
      frameStroke: '#57534e',
      nodes: [
        { stroke: '#fb923c', fill: '#331d14' },
        { stroke: '#fbbf24', fill: '#302412' },
        { stroke: '#60a5fa', fill: '#17233b' },
        { stroke: '#4ade80', fill: '#14291d' },
      ],
      sticky: { stroke: '#facc15', fill: '#302a14' },
    },
  },
  {
    id: 'botanical',
    label: 'Sage Botanical',
    swatches: ['#0b6e4f', '#0f766e', '#6d28d9'],
    light: {
      ink: '#0d1612',
      connector: '#3f5349',
      frameStroke: '#92a89d',
      nodes: [
        { stroke: '#0b6e4f', fill: '#e8f6f0' },
        { stroke: '#0f766e', fill: '#e6f6f5' },
        { stroke: '#3f6212', fill: '#f2f9e8' },
        { stroke: '#6d28d9', fill: '#f3edff' },
      ],
      sticky: { stroke: '#b45309', fill: '#fdf6e3' },
    },
    dark: {
      ink: '#f1f5f3',
      connector: '#86a395',
      frameStroke: '#3b5247',
      nodes: [
        { stroke: '#34d399', fill: '#102b22' },
        { stroke: '#2dd4bf', fill: '#102a29' },
        { stroke: '#a3e635', fill: '#1e2b14' },
        { stroke: '#c084fc', fill: '#26183b' },
      ],
      sticky: { stroke: '#f59e0b', fill: '#2e2412' },
    },
  },
  {
    id: 'monochrome',
    label: 'Swiss Ink',
    swatches: ['#111827', '#4b5563', '#d1341b'],
    light: {
      ink: '#090b0f',
      connector: '#374151',
      frameStroke: '#9ca3af',
      nodes: [
        { stroke: '#111827', fill: '#ffffff' },
        { stroke: '#374151', fill: '#f3f4f6' },
        { stroke: '#d1341b', fill: '#fff1ee' },
        { stroke: '#1f2937', fill: '#f9fafb' },
      ],
      sticky: { stroke: '#d1341b', fill: '#fff7ed' },
    },
    dark: {
      ink: '#f9fafb',
      connector: '#9ca3af',
      frameStroke: '#4b5563',
      nodes: [
        { stroke: '#e5e7eb', fill: '#181b22' },
        { stroke: '#9ca3af', fill: '#20242e' },
        { stroke: '#fb7185', fill: '#331920' },
        { stroke: '#d1d5db', fill: '#1c2029' },
      ],
      sticky: { stroke: '#f97316', fill: '#2e1d14' },
    },
  },
];

export function harmonizeBoardElements(
  elements: ExcalidrawElement[],
  paletteId: HarmonizePaletteId,
  theme: 'light' | 'dark'
): ExcalidrawElement[] {
  const spec = HARMONIZE_PALETTES.find((p) => p.id === paletteId) || HARMONIZE_PALETTES[0];
  const mode = theme === 'dark' ? spec.dark : spec.light;
  let shapeIndex = 0;

  return elements.map((el) => {
    if (el.isDeleted || el.locked || el.type === 'image') return el;
    if (el.type === 'frame') {
      return { ...el, strokeColor: mode.frameStroke, version: el.version + 1 };
    }
    if (el.type === 'arrow' || el.type === 'line') {
      return { ...el, strokeColor: mode.connector, version: el.version + 1 };
    }
    if (el.type === 'text') {
      return { ...el, strokeColor: mode.ink, version: el.version + 1 };
    }
    if (el.type === 'sticky') {
      return {
        ...el,
        strokeColor: mode.sticky.stroke,
        backgroundColor: mode.sticky.fill,
        fillStyle: 'solid',
        version: el.version + 1,
      };
    }
    const pair = mode.nodes[shapeIndex % mode.nodes.length];
    shapeIndex += 1;
    return {
      ...el,
      strokeColor: pair.stroke,
      backgroundColor: el.backgroundColor === 'transparent' ? 'transparent' : pair.fill,
      fillStyle: el.backgroundColor === 'transparent' ? el.fillStyle : 'solid',
      gradientEndColor: undefined,
      version: el.version + 1,
    };
  });
}

/**
 * Pillar 4: Swap Positions of Two Elements While Keeping All Arrows Bound
 */
export function swapTwoElements(
  elements: ExcalidrawElement[],
  idA: string,
  idB: string
): ExcalidrawElement[] {
  const elA = elements.find((e) => e.id === idA && !e.isDeleted && !e.locked);
  const elB = elements.find((e) => e.id === idB && !e.isDeleted && !e.locked);
  if (!elA || !elB || idA === idB) return elements;

  const bA = getNormalizedBounds(elA);
  const bB = getNormalizedBounds(elB);
  const dxA = bB.centerX - bA.centerX;
  const dyA = bB.centerY - bA.centerY;

  const swapped = elements.map((el) => {
    if (el.id === idA) {
      return { ...el, x: Math.round(el.x + dxA), y: Math.round(el.y + dyA), version: el.version + 1 };
    }
    if (el.id === idB) {
      return { ...el, x: Math.round(el.x - dxA), y: Math.round(el.y - dyA), version: el.version + 1 };
    }
    return el;
  });

  return recomputeBoundArrows(swapped, new Set([idA, idB]));
}

/**
 * Pillar 4: Real-Time & On-Drop Drag-to-Swap Candidate Detection
 * Detects when a single dragged card hovers squarely over another unlocked card in a row/grid.
 */
export function findDragSwapCandidate(
  draggedEl: ExcalidrawElement,
  allElements: ExcalidrawElement[]
): ExcalidrawElement | null {
  if (
    draggedEl.locked ||
    draggedEl.type === 'arrow' ||
    draggedEl.type === 'line' ||
    draggedEl.type === 'frame' ||
    draggedEl.type === 'freedraw'
  ) {
    return null;
  }

  const db = getNormalizedBounds(draggedEl);
  const draggedArea = Math.max(1, db.width * db.height);
  let bestTarget: ExcalidrawElement | null = null;
  let bestScore = 0;

  for (const el of allElements) {
    if (
      el.id === draggedEl.id ||
      el.isDeleted ||
      el.locked ||
      el.type === 'arrow' ||
      el.type === 'line' ||
      el.type === 'frame' ||
      el.type === 'freedraw'
    ) {
      continue;
    }
    const tb = getNormalizedBounds(el);
    const ix = Math.max(0, Math.min(db.maxX, tb.maxX) - Math.max(db.minX, tb.minX));
    const iy = Math.max(0, Math.min(db.maxY, tb.maxY) - Math.max(db.minY, tb.minY));
    const interArea = ix * iy;
    if (interArea <= 0) continue;

    const targetArea = Math.max(1, tb.width * tb.height);
    const ratio = interArea / Math.min(draggedArea, targetArea);
    const centerInside =
      db.centerX >= tb.minX &&
      db.centerX <= tb.maxX &&
      db.centerY >= tb.minY &&
      db.centerY <= tb.maxY;

    if (centerInside || ratio >= 0.28) {
      const score = ratio + (centerInside ? 0.5 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestTarget = el;
      }
    }
  }

  return bestTarget;
}

/**
 * Computes live non-destructive preview positions while dragging card A over card B:
 * B smoothly glides into A's original vacated slot and every connected arrow follows in real time!
 */
export function buildDragSwapPreview(
  allElements: ExcalidrawElement[],
  draggedId: string,
  targetId: string,
  draggedOrigPos: Point
): ExcalidrawElement[] {
  const dragged = allElements.find((e) => e.id === draggedId);
  const target = allElements.find((e) => e.id === targetId);
  if (!dragged || !target) return allElements;

  const origCenterX = draggedOrigPos.x + Math.abs(dragged.width) / 2;
  const origCenterY = draggedOrigPos.y + Math.abs(dragged.height) / 2;
  const tb = getNormalizedBounds(target);
  const nextTargetX = Math.round(target.x + (origCenterX - tb.centerX));
  const nextTargetY = Math.round(target.y + (origCenterY - tb.centerY));

  const previewed = allElements.map((el) =>
    el.id === targetId ? { ...el, x: nextTargetX, y: nextTargetY } : el
  );
  return recomputeBoundArrows(previewed, new Set([draggedId, targetId]));
}

/**
 * Commits a drag-to-swap cleanly: dragged card snaps onto target's center,
 * target snaps onto dragged card's original pre-drag center, and all bound arrows stay attached.
 */
export function commitDragSwap(
  allElements: ExcalidrawElement[],
  draggedId: string,
  targetId: string,
  draggedOrigPos: Point
): ExcalidrawElement[] {
  const dragged = allElements.find((e) => e.id === draggedId);
  const target = allElements.find((e) => e.id === targetId);
  if (!dragged || !target) return allElements;

  const origCenterX = draggedOrigPos.x + Math.abs(dragged.width) / 2;
  const origCenterY = draggedOrigPos.y + Math.abs(dragged.height) / 2;
  const tb = getNormalizedBounds(target);
  const db = getNormalizedBounds(dragged);

  const nextDraggedX = Math.round(dragged.x + (tb.centerX - db.centerX));
  const nextDraggedY = Math.round(dragged.y + (tb.centerY - db.centerY));
  const nextTargetX = Math.round(target.x + (origCenterX - tb.centerX));
  const nextTargetY = Math.round(target.y + (origCenterY - tb.centerY));

  const swapped = allElements.map((el) => {
    if (el.id === draggedId) {
      return { ...el, x: nextDraggedX, y: nextDraggedY, version: el.version + 1 };
    }
    if (el.id === targetId) {
      return { ...el, x: nextTargetX, y: nextTargetY, version: el.version + 1 };
    }
    return el;
  });

  return recomputeBoundArrows(swapped, new Set([draggedId, targetId]));
}

/**
 * Pillar 5: Smart Clipboard Classification & Conversion ("Paste Anything" Magic)
 */
export type ClipboardPayloadKind = 'url' | 'table' | 'outline' | 'plain';

export interface ClassifiedClipboard {
  kind: ClipboardPayloadKind;
  raw: string;
  itemCount: number;
  summary: string;
}

export function classifyClipboardText(rawText: string): ClassifiedClipboard {
  const trimmed = rawText.trim();
  if (!trimmed) return { kind: 'plain', raw: '', itemCount: 0, summary: '' };

  // 1. Single URL
  if (/^https?:\/\/[^\s]+$/i.test(trimmed) && !trimmed.includes('\n')) {
    let host = trimmed;
    try {
      host = new URL(trimmed).hostname.replace(/^www\./, '');
    } catch {
      // keep raw
    }
    return { kind: 'url', raw: trimmed, itemCount: 1, summary: host };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  // 2. CSV / TSV / Pipe table (>=2 rows, >=2 consistent columns)
  if (lines.length >= 2) {
    const tabCols = lines.map((l) => l.split('\t').length);
    if (tabCols.every((c) => c >= 2)) {
      return {
        kind: 'table',
        raw: trimmed,
        itemCount: lines.length,
        summary: `${lines.length}×${Math.max(...tabCols)} table`,
      };
    }
    const pipeCols = lines
      .filter((l) => !/^\|?[\s-:|]+\|?$/.test(l))
      .map((l) =>
        l
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|').length
      );
    if (pipeCols.length >= 2 && pipeCols.every((c) => c >= 2)) {
      return {
        kind: 'table',
        raw: trimmed,
        itemCount: pipeCols.length,
        summary: `${pipeCols.length}×${Math.max(...pipeCols)} table`,
      };
    }
    const csvCols = lines.map((l) => l.split(',').length);
    if (csvCols.every((c) => c >= 2 && c === csvCols[0])) {
      return {
        kind: 'table',
        raw: trimmed,
        itemCount: lines.length,
        summary: `${lines.length}×${csvCols[0]} CSV`,
      };
    }
  }

  // 3. Multi-line bulleted / numbered / indented outline (2+ items)
  const bulletLines = lines.filter((l) => /^\s*([-*•+]|\d+[.)]|\[\s?[xX]?\])\s+/.test(l));
  if (lines.length >= 2 && (bulletLines.length >= 2 || lines.length >= 3)) {
    return {
      kind: 'outline',
      raw: trimmed,
      itemCount: lines.length,
      summary: `${lines.length} items`,
    };
  }

  return { kind: 'plain', raw: trimmed, itemCount: 1, summary: 'Text' };
}

export type SmartPasteMode =
  | 'flowchart'
  | 'mindmap'
  | 'checklist'
  | 'table'
  | 'stickyMatrix'
  | 'linkcard'
  | 'text';

export function buildElementsFromSmartPaste(
  rawText: string,
  mode: SmartPasteMode,
  origin: Point,
  theme: 'light' | 'dark'
): ExcalidrawElement[] {
  const stroke = theme === 'dark' ? '#6e91ff' : '#254edb';
  const fill = theme === 'dark' ? '#172240' : '#ebf0ff';
  const ink = theme === 'dark' ? '#f4f6fb' : '#0b0f19';
  const lines = rawText
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.replace(/^([-*•+]|\d+[.)]|\[\s?[xX]?\])\s+/, '').trim());

  if (mode === 'linkcard') {
    let host = 'Link';
    let pathHint = rawText.trim();
    try {
      const u = new URL(rawText.trim());
      host = u.hostname.replace(/^www\./, '');
      pathHint = u.pathname && u.pathname !== '/' ? `${host}${u.pathname}` : host;
    } catch {
      // fallback
    }
    return [
      createExcalidrawElement({
        type: 'rectangle',
        x: Math.round(origin.x - 140),
        y: Math.round(origin.y - 42),
        width: 280,
        height: 84,
        strokeColor: stroke,
        backgroundColor: fill,
        fillStyle: 'solid',
        borderRadius: 14,
        shadow: 'subtle',
        fontSize: 14,
        text: `${host}\n${pathHint.slice(0, 48)}`,
      }),
    ];
  }

  if (mode === 'table') {
    const rawRows = rawText
      .trim()
      .split(/\r?\n/)
      .filter((l) => l.trim() && !/^\|?[\s-:|]+\|?$/.test(l));
    const parsedRows = rawRows.map((row) => {
      if (row.includes('\t')) return row.split('\t').map((c) => c.trim());
      if (row.includes('|')) {
        return row
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      }
      return row.split(',').map((c) => c.trim());
    });
    const maxCols = Math.max(2, ...parsedRows.map((r) => r.length));
    const normalizedRows = parsedRows.slice(0, 12).map((r) => {
      const padded = [...r];
      while (padded.length < maxCols) padded.push('');
      return padded.slice(0, maxCols);
    });
    const w = Math.min(720, Math.max(280, maxCols * 124));
    const h = Math.min(480, Math.max(120, normalizedRows.length * 42));
    return [
      createExcalidrawElement({
        type: 'table',
        x: Math.round(origin.x - w / 2),
        y: Math.round(origin.y - h / 2),
        width: w,
        height: h,
        strokeColor: ink,
        backgroundColor: theme === 'dark' ? '#121620' : '#ffffff',
        fillStyle: 'solid',
        tableData: { rows: normalizedRows, headerRow: true },
      }),
    ];
  }

  if (mode === 'stickyMatrix') {
    const rawRows = rawText
      .trim()
      .split(/\r?\n/)
      .filter((l) => l.trim() && !/^\|?[\s-:|]+\|?$/.test(l));
    const parsedRows = rawRows.map((row) => {
      if (row.includes('\t')) return row.split('\t').map((c) => c.trim());
      if (row.includes('|')) {
        return row
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      }
      if (row.includes(',')) return row.split(',').map((c) => c.trim());
      return [row.replace(/^([-*•+]|\d+[.)]|\[\s?[xX]?\])\s+/, '').trim()];
    });
    const isMultiCol = parsedRows.some((r) => r.length > 1);
    const palette =
      theme === 'dark'
        ? [
            { bg: '#332512', stroke: '#f59e0b', text: '#fef3c7' },
            { bg: '#102b23', stroke: '#34d399', text: '#d1fae5' },
            { bg: '#172240', stroke: '#6e91ff', text: '#dbeafe' },
            { bg: '#2e1a36', stroke: '#c084fc', text: '#f3e8ff' },
            { bg: '#381924', stroke: '#fb7185', text: '#ffe4e6' },
          ]
        : [
            { bg: '#fef08a', stroke: '#eab308', text: '#1f2937' },
            { bg: '#bbf7d0', stroke: '#22c55e', text: '#1f2937' },
            { bg: '#bfdbfe', stroke: '#3b82f6', text: '#1f2937' },
            { bg: '#e9d5ff', stroke: '#a855f7', text: '#1f2937' },
            { bg: '#fed7aa', stroke: '#f97316', text: '#1f2937' },
          ];
    const cardW = 180;
    const cardH = 168;
    const gap = 22;

    if (isMultiCol) {
      const cols = Math.min(6, Math.max(2, ...parsedRows.map((r) => r.length)));
      const rows = parsedRows.slice(0, 8);
      const totalW = cols * cardW + (cols - 1) * gap;
      const totalH = rows.length * cardH + (rows.length - 1) * gap;
      const startX = Math.round(origin.x - totalW / 2);
      const startY = Math.round(origin.y - totalH / 2);
      const stickies: ExcalidrawElement[] = [];
      rows.forEach((rowCells, rIdx) => {
        rowCells.slice(0, cols).forEach((cellText, cIdx) => {
          if (!cellText) return;
          const swatch = palette[cIdx % palette.length];
          stickies.push(
            createExcalidrawElement({
              type: 'sticky',
              x: startX + cIdx * (cardW + gap),
              y: startY + rIdx * (cardH + gap),
              width: cardW,
              height: cardH,
              backgroundColor: swatch.bg,
              strokeColor: swatch.stroke,
              textColor: swatch.text,
              fillStyle: 'solid',
              shadow: 'subtle',
              fontSize: 15,
              text: cellText,
            })
          );
        });
      });
      return stickies;
    }

    const items = lines.slice(0, 20);
    const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(items.length))));
    const rowCount = Math.ceil(items.length / cols);
    const totalW = cols * cardW + (cols - 1) * gap;
    const totalH = rowCount * cardH + (rowCount - 1) * gap;
    const startX = Math.round(origin.x - totalW / 2);
    const startY = Math.round(origin.y - totalH / 2);
    return items.map((itemText, idx) => {
      const cIdx = idx % cols;
      const rIdx = Math.floor(idx / cols);
      const swatch = palette[idx % palette.length];
      return createExcalidrawElement({
        type: 'sticky',
        x: startX + cIdx * (cardW + gap),
        y: startY + rIdx * (cardH + gap),
        width: cardW,
        height: cardH,
        backgroundColor: swatch.bg,
        strokeColor: swatch.stroke,
        textColor: swatch.text,
        fillStyle: 'solid',
        shadow: 'subtle',
        fontSize: 15,
        text: itemText,
      });
    });
  }

  if (mode === 'checklist') {
    const body = lines.map((l) => `[ ] ${l}`).join('\n');
    const h = Math.max(150, computeAutoFitTextHeight(body, 224, 15, 28));
    return [
      createExcalidrawElement({
        type: 'sticky',
        x: Math.round(origin.x - 116),
        y: Math.round(origin.y - h / 2),
        width: 232,
        height: h,
        strokeColor: theme === 'dark' ? '#f59e0b' : '#c26b13',
        backgroundColor: theme === 'dark' ? '#332512' : '#fff4df',
        fillStyle: 'solid',
        shadow: 'subtle',
        fontSize: 15,
        text: body,
      }),
    ];
  }

  if (mode === 'flowchart') {
    const items = lines.slice(0, 12);
    const created: ExcalidrawElement[] = [];
    const nodeW = 196;
    const nodeH = 66;
    const gap = 76;
    const startX = Math.round(origin.x - ((items.length * (nodeW + gap) - gap) / 2));
    const y = Math.round(origin.y - nodeH / 2);

    const nodeEls: ExcalidrawElement[] = items.map((label, idx) =>
      createExcalidrawElement({
        type: 'rectangle',
        x: startX + idx * (nodeW + gap),
        y,
        width: nodeW,
        height: nodeH,
        strokeColor: stroke,
        backgroundColor: fill,
        fillStyle: 'solid',
        borderRadius: 12,
        shadow: 'subtle',
        fontSize: 15,
        text: label,
      })
    );
    created.push(...nodeEls);

    for (let i = 0; i < nodeEls.length - 1; i++) {
      const a = nodeEls[i];
      const b = nodeEls[i + 1];
      created.push(
        createExcalidrawElement({
          type: 'arrow',
          x: a.x + a.width,
          y: a.y + a.height / 2,
          width: b.x - (a.x + a.width),
          height: 0,
          points: [
            { x: 0, y: 0 },
            { x: b.x - (a.x + a.width), y: 0 },
          ],
          strokeColor: stroke,
          strokeWidth: 2,
          arrowRouting: 'straight',
          endArrowhead: 'arrow',
          startBinding: { elementId: a.id, focus: 0, gap: 6, port: 'right' },
          endBinding: { elementId: b.id, focus: 0, gap: 6, port: 'left' },
        })
      );
    }
    return created;
  }

  if (mode === 'mindmap') {
    const items = lines.slice(0, 12);
    const rootLabel = items[0] || 'Central Idea';
    const children = items.slice(1);
    const root = createExcalidrawElement({
      type: 'rectangle',
      x: Math.round(origin.x - 190),
      y: Math.round(origin.y - 36),
      width: 196,
      height: 72,
      strokeColor: stroke,
      backgroundColor: fill,
      fillStyle: 'solid',
      borderRadius: 16,
      shadow: 'lifted',
      fontSize: 16,
      text: rootLabel,
    });
    const out: ExcalidrawElement[] = [root];
    const branchH = 56;
    const vGap = 24;
    const totalH = children.length * branchH + Math.max(0, children.length - 1) * vGap;
    const startY = Math.round(origin.y - totalH / 2);
    const childX = root.x + root.width + 110;

    children.forEach((label, idx) => {
      const cy = startY + idx * (branchH + vGap);
      const child = createExcalidrawElement({
        type: 'rectangle',
        x: childX,
        y: cy,
        width: 190,
        height: branchH,
        strokeColor: theme === 'dark' ? '#34d399' : '#0d7a52',
        backgroundColor: theme === 'dark' ? '#102b23' : '#e6f7f0',
        fillStyle: 'solid',
        borderRadius: 12,
        shadow: 'subtle',
        fontSize: 14,
        text: label,
        mindmapParentId: root.id,
      });
      const sx = root.x + root.width;
      const sy = root.y + root.height / 2;
      const ex = child.x;
      const ey = child.y + child.height / 2;
      out.push(child);
      out.push(
        createExcalidrawElement({
          type: 'arrow',
          x: sx,
          y: sy,
          width: ex - sx,
          height: ey - sy,
          points: [
            { x: 0, y: 0 },
            { x: ex - sx, y: ey - sy },
          ],
          strokeColor: stroke,
          strokeWidth: 2,
          arrowRouting: 'curved',
          endArrowhead: 'arrow',
          startBinding: { elementId: root.id, focus: 0, gap: 6, port: 'right' },
          endBinding: { elementId: child.id, focus: 0, gap: 6, port: 'left' },
        })
      );
    });
    return out;
  }

  // Fallback plain text box
  const h = Math.max(44, computeAutoFitTextHeight(rawText.trim(), 260, 16, 16));
  return [
    createExcalidrawElement({
      type: 'text',
      x: Math.round(origin.x - 130),
      y: Math.round(origin.y - h / 2),
      width: 260,
      height: h,
      strokeColor: ink,
      backgroundColor: 'transparent',
      fontSize: 16,
      text: rawText.trim(),
    }),
  ];
}

/**
 * Pillar 8: Zero-Backend Offline Shareable URL Codec (`#velum-board=...`)
 * Uses native CompressionStream('deflate-raw') when available, with clean UTF-8 base64url fallback.
 */
export const OFFLINE_URL_HASH_PREFIX = '#velum-board=';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

async function compressBytes(input: Uint8Array): Promise<{ compressed: boolean; bytes: Uint8Array }> {
  if (typeof CompressionStream === 'undefined') {
    return { compressed: false, bytes: input };
  }
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    writer.write(new Uint8Array(input));
    writer.close();
    const out = await new Response(cs.readable).arrayBuffer();
    return { compressed: true, bytes: new Uint8Array(out) };
  } catch {
    return { compressed: false, bytes: input };
  }
}

async function decompressBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream unavailable');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(new Uint8Array(input));
  writer.close();
  const out = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(out);
}

export interface OfflineSharedBoardPayload {
  v: 1;
  title: string;
  elements: ExcalidrawElement[];
  theme?: 'light' | 'dark';
}

export async function encodeBoardToUrlHash(
  scene: Pick<SceneDocument, 'title' | 'elements' | 'appState'>
): Promise<string> {
  const compactElements = scene.elements
    .filter((e) => !e.isDeleted)
    .map((e) => {
      // Omit huge embedded image dataUrls from URL hash to stay browser-safe
      if (e.imageDataUrl && e.imageDataUrl.length > 4096) {
        return { ...e, imageDataUrl: undefined };
      }
      return e;
    });

  const payload: OfflineSharedBoardPayload = {
    v: 1,
    title: scene.title || 'Shared Board',
    elements: compactElements,
    theme: scene.appState?.theme || 'light',
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const { compressed, bytes } = await compressBytes(jsonBytes);
  const tag = compressed ? 'z.' : 'p.';
  return `${OFFLINE_URL_HASH_PREFIX}${tag}${bytesToBase64Url(bytes)}`;
}

export async function decodeBoardFromUrlHash(
  hash: string
): Promise<OfflineSharedBoardPayload | null> {
  if (!hash || !hash.startsWith(OFFLINE_URL_HASH_PREFIX)) return null;
  const body = hash.slice(OFFLINE_URL_HASH_PREFIX.length).trim();
  if (body.length < 4) return null;

  try {
    let rawBytes: Uint8Array;
    if (body.startsWith('z.')) {
      rawBytes = await decompressBytes(base64UrlToBytes(body.slice(2)));
    } else if (body.startsWith('p.')) {
      rawBytes = base64UrlToBytes(body.slice(2));
    } else {
      rawBytes = base64UrlToBytes(body);
    }
    const parsed = JSON.parse(new TextDecoder().decode(rawBytes)) as OfflineSharedBoardPayload;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.elements)) return null;
    return parsed;
  } catch {
    return null;
  }
}
