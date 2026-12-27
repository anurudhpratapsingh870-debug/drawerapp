import type { ExcalidrawElement } from '../types/excalidraw';

export interface ElkLayoutOptions {
  direction?: 'RIGHT' | 'DOWN' | 'LEFT' | 'UP';
  nodeSpacing?: number;
  layerSpacing?: number;
  padding?: number;
}

export interface ElkNodeInput {
  id: string;
  width: number;
  height: number;
}

export interface ElkEdgeInput {
  id: string;
  source: string;
  target: string;
}

export interface ElkLayoutResult {
  positions: Map<string, { x: number; y: number }>;
  engine: 'elk-layered' | 'fallback-grid';
}

/**
 * Computes orthogonal, crossing-minimized layered node positions using `elkjs`
 * (pure JavaScript, zero native dependencies). Works identically in browser and Node.
 */
export async function computeElkGraphLayout(
  nodes: ElkNodeInput[],
  edges: ElkEdgeInput[],
  options: ElkLayoutOptions = {}
): Promise<ElkLayoutResult> {
  const positions = new Map<string, { x: number; y: number }>();
  if (nodes.length === 0) return { positions, engine: 'elk-layered' };

  const direction = options.direction || 'RIGHT';
  const nodeSpacing = options.nodeSpacing ?? 48;
  const layerSpacing = options.layerSpacing ?? 84;
  const padding = options.padding ?? 48;
  const validNodeIds = new Set(nodes.map((n) => n.id));
  const safeEdges = edges.filter((e) => validNodeIds.has(e.source) && validNodeIds.has(e.target));

  try {
    const ELKModule = (await import('elkjs/lib/elk.bundled.js')) as unknown as {
      default?: new () => { layout: (graph: Record<string, unknown>) => Promise<{ children?: Array<{ id: string; x?: number; y?: number }> }> };
    };
    const ELKCtor = ELKModule.default || (ELKModule as unknown as new () => { layout: (graph: Record<string, unknown>) => Promise<{ children?: Array<{ id: string; x?: number; y?: number }> }> });
    const elk = new ELKCtor();
    const graph = {
      id: 'root',
      layoutOptions: {
        'elk.algorithm': 'layered',
        'elk.direction': direction,
        'elk.spacing.nodeNode': String(nodeSpacing),
        'elk.layered.spacing.nodeNodeBetweenLayers': String(layerSpacing),
        'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
        'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
        'elk.padding': `[top=${padding},left=${padding},bottom=${padding},right=${padding}]`,
      },
      children: nodes.map((n) => ({
        id: n.id,
        width: Math.max(40, Math.round(n.width)),
        height: Math.max(32, Math.round(n.height)),
      })),
      edges: safeEdges.map((e) => ({
        id: e.id,
        sources: [e.source],
        targets: [e.target],
      })),
    };

    const out = await elk.layout(graph);
    for (const child of out.children || []) {
      positions.set(child.id, {
        x: Math.round(child.x ?? padding),
        y: Math.round(child.y ?? padding),
      });
    }
    return { positions, engine: 'elk-layered' };
  } catch {
    // Clean deterministic non-overlapping grid fallback
    const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length)));
    let col = 0;
    let row = 0;
    const cellW = 240;
    const cellH = 140;
    for (const n of nodes) {
      positions.set(n.id, {
        x: padding + col * cellW,
        y: padding + row * cellH,
      });
      col += 1;
      if (col >= cols) {
        col = 0;
        row += 1;
      }
    }
    return { positions, engine: 'fallback-grid' };
  }
}

/**
 * Arranges live canvas architecture elements using ELK layered layout and
 * snaps connected arrow endpoints cleanly to node centers.
 */
export async function arrangeElementsWithElk(
  elements: ExcalidrawElement[],
  options: ElkLayoutOptions = {}
): Promise<{ elements: ExcalidrawElement[]; engine: 'elk-layered' | 'fallback-grid'; movedCount: number }> {
  const activeNodes = elements.filter(
    (el) =>
      !el.isDeleted &&
      !el.isHidden &&
      el.type !== 'arrow' &&
      el.type !== 'line' &&
      el.type !== 'freedraw' &&
      el.type !== 'text' &&
      el.type !== 'frame' &&
      el.shapeVariant !== 'vpc-boundary' &&
      el.shapeVariant !== 'swimlane'
  );
  if (activeNodes.length < 2) {
    return { elements, engine: 'elk-layered', movedCount: 0 };
  }

  const connectors = elements.filter(
    (el) => !el.isDeleted && !el.isHidden && (el.type === 'arrow' || el.type === 'line')
  );
  const edges: ElkEdgeInput[] = [];
  for (const c of connectors) {
    const src = c.startBinding?.elementId;
    const dst = c.endBinding?.elementId;
    if (src && dst && src !== dst) {
      edges.push({ id: c.id, source: src, target: dst });
    }
  }

  const { positions, engine } = await computeElkGraphLayout(
    activeNodes.map((n) => ({ id: n.id, width: n.width || 160, height: n.height || 72 })),
    edges,
    options
  );

  let movedCount = 0;
  const centerById = new Map<string, { x: number; y: number }>();
  const updated = elements.map((el) => {
    const pos = positions.get(el.id);
    if (!pos) return el;
    movedCount += 1;
    centerById.set(el.id, { x: pos.x + (el.width || 160) / 2, y: pos.y + (el.height || 72) / 2 });
    return { ...el, x: pos.x, y: pos.y, version: (el.version || 0) + 1 };
  });

  const withArrows = updated.map((el) => {
    if (el.type !== 'arrow' && el.type !== 'line') return el;
    const s = el.startBinding?.elementId ? centerById.get(el.startBinding.elementId) : null;
    const e = el.endBinding?.elementId ? centerById.get(el.endBinding.elementId) : null;
    if (!s || !e) return el;
    return {
      ...el,
      x: s.x,
      y: s.y,
      width: e.x - s.x,
      height: e.y - s.y,
      points: [
        { x: 0, y: 0 },
        { x: e.x - s.x, y: e.y - s.y },
      ],
      version: (el.version || 0) + 1,
    };
  });

  return { elements: withArrows, engine, movedCount };
}
