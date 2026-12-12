import {
  ArchitectureIconKey,
  DiagramLayoutDirection,
  ExcalidrawElement,
  FillStyle,
  Point,
  RoughnessLevel,
  WorkspaceTierMode,
} from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';
import { recomputeBoundArrows } from './excalidrawGeometry';
import { untangleConnectedGraph } from './canvasFlowEngine';
import {
  createC4ContainerElement,
  createCalloutPinElement,
  createChecklistCardElement,
  createPrioritizationMatrix2x2,
  createSmartStickyElement,
  createVpcBoundaryElement,
} from './workspaceModeEngine';

export interface AIGeneratedNodeSpec {
  id: string;
  label: string;
  subtitle?: string;
  description?: string;
  kind?: 'c4' | 'service' | 'database' | 'cache' | 'queue' | 'gateway' | 'sticky' | 'checklist' | 'matrix' | 'vpc' | 'callout' | 'wireframe' | 'diamond' | 'ellipse' | 'rectangle';
  iconKey?: ArchitectureIconKey;
  colorToken?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet' | 'slate';
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  checklistItems?: string[];
  parentBoundaryId?: string;
}

export interface AIGeneratedEdgeSpec {
  from: string;
  to: string;
  label?: string;
  routing?: 'straight' | 'curved' | 'elbow';
  dashed?: boolean;
}

export interface AIGenerateResponsePayload {
  title: string;
  summary: string;
  mode: 'create' | 'edit';
  newNodes: AIGeneratedNodeSpec[];
  updatedNodes?: Array<{ id: string; label?: string; subtitle?: string; description?: string }>;
  newEdges: AIGeneratedEdgeSpec[];
  removedNodeIds?: string[];
}

export interface PhotoToCanvasNodeSpec {
  id: string;
  label: string;
  subtitle?: string;
  kind?: 'rectangle' | 'diamond' | 'ellipse' | 'sticky' | 'database' | 'vpc' | 'c4';
  xPct: number;
  yPct: number;
  wPct?: number;
  hPct?: number;
  iconKey?: ArchitectureIconKey;
  colorToken?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet' | 'slate';
}

export interface PhotoToCanvasPayload {
  title: string;
  summary: string;
  nodes: PhotoToCanvasNodeSpec[];
  edges: AIGeneratedEdgeSpec[];
}

export interface AuditFinding {
  id: string;
  nodeId: string;
  nodeLabel?: string;
  severity: 'critical' | 'warning' | 'tip';
  title: string;
  detail: string;
  fixLabel: string;
  addNodeLabel?: string;
  addNodeSubtitle?: string;
  addIconKey?: ArchitectureIconKey;
  linkLabel?: string;
  dismissed?: boolean;
}

export interface WorkshopSynthesisPayload {
  summary: string;
  clusters: Array<{
    title: string;
    color: string;
    stickyIds: string[];
  }>;
  checklistTitle: string;
  checklistItems: Array<{ text: string; priority: 'P0' | 'P1' | 'P2' }>;
}

const TOKEN_COLORS: Record<
  NonNullable<AIGeneratedNodeSpec['colorToken']>,
  { light: { stroke: string; bg: string; text: string }; dark: { stroke: string; bg: string; text: string } }
> = {
  indigo: {
    light: { stroke: '#4F46E5', bg: '#EEF2FF', text: '#1E1B4B' },
    dark: { stroke: '#818CF8', bg: '#1E1B4B', text: '#E0E7FF' },
  },
  emerald: {
    light: { stroke: '#059669', bg: '#ECFDF5', text: '#064E3B' },
    dark: { stroke: '#34D399', bg: '#064E3B', text: '#D1FAE5' },
  },
  amber: {
    light: { stroke: '#D97706', bg: '#FFFBEB', text: '#78350F' },
    dark: { stroke: '#FBBF24', bg: '#451A03', text: '#FEF3C7' },
  },
  rose: {
    light: { stroke: '#E11D48', bg: '#FFF1F2', text: '#881337' },
    dark: { stroke: '#FB7185', bg: '#4C0519', text: '#FFE4E6' },
  },
  sky: {
    light: { stroke: '#0284C7', bg: '#F0F9FF', text: '#0C4A6E' },
    dark: { stroke: '#38BDF8', bg: '#082F49', text: '#E0F2FE' },
  },
  violet: {
    light: { stroke: '#7C3AED', bg: '#F5F3FF', text: '#4C1D95' },
    dark: { stroke: '#A78BFA', bg: '#2E1065', text: '#EDE9FE' },
  },
  slate: {
    light: { stroke: '#334155', bg: '#F8FAFC', text: '#0F172A' },
    dark: { stroke: '#94A3B8', bg: '#1E293B', text: '#F1F5F9' },
  },
};

function resolvePalette(
  token: AIGeneratedNodeSpec['colorToken'] | undefined,
  theme: 'light' | 'dark'
) {
  const entry = TOKEN_COLORS[token || 'indigo'] || TOKEN_COLORS.indigo;
  return theme === 'dark' ? entry.dark : entry.light;
}

function buildStyledArchitectureCard(
  opts: {
    label: string;
    subtitle?: string;
    iconKey?: ArchitectureIconKey;
    shapeVariant?: ExcalidrawElement['shapeVariant'];
    strokeColor: string;
    backgroundColor: string;
    textColor: string;
    width?: number;
    height?: number;
  },
  center: Point
): ExcalidrawElement {
  const w = opts.width || 196;
  const h = opts.height || 86;
  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - w / 2),
    y: Math.round(center.y - h / 2),
    width: w,
    height: h,
    text: opts.label,
    subtitle: opts.subtitle || '',
    iconKey: opts.iconKey || 'service',
    shapeVariant: opts.shapeVariant,
    strokeColor: opts.strokeColor,
    backgroundColor: opts.backgroundColor,
    textColor: opts.textColor,
    fillStyle: 'solid',
    strokeWidth: 2,
    roughness: 0,
    fontFamily: 2,
    fontSize: 14,
    fontWeight: 'bold',
    borderRadius: 12,
    shadow: 'subtle',
  });
}

function buildConnector(
  fromEl: ExcalidrawElement,
  toEl: ExcalidrawElement,
  edge: AIGeneratedEdgeSpec,
  theme: 'light' | 'dark',
  roughness: RoughnessLevel,
  animatedFlow = false
): ExcalidrawElement {
  const fb = getNormalizedBounds(fromEl);
  const tb = getNormalizedBounds(toEl);
  const dx = tb.centerX - fb.centerX;
  const dy = tb.centerY - fb.centerY;
  const startPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : dy >= 0 ? 'bottom' : 'top';
  const endPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'left' : 'right') : dy >= 0 ? 'top' : 'bottom';
  const sx = startPort === 'right' ? fb.maxX : startPort === 'left' ? fb.minX : fb.centerX;
  const sy = startPort === 'bottom' ? fb.maxY : startPort === 'top' ? fb.minY : fb.centerY;
  const ex = endPort === 'right' ? tb.maxX : endPort === 'left' ? tb.minX : tb.centerX;
  const ey = endPort === 'bottom' ? tb.maxY : endPort === 'top' ? tb.minY : tb.centerY;

  return createExcalidrawElement({
    type: 'arrow',
    x: sx,
    y: sy,
    width: ex - sx,
    height: ey - sy,
    points: [
      { x: 0, y: 0 },
      { x: ex - sx, y: ey - sy },
    ],
    text: edge.label || '',
    strokeColor: theme === 'dark' ? '#94A3B8' : '#334155',
    strokeWidth: 2,
    strokeStyle: edge.dashed ? 'dashed' : 'solid',
    arrowRouting: edge.routing || (roughness === 0 ? 'elbow' : 'curved'),
    animatedFlow,
    roughness,
    fontFamily: roughness === 0 ? 3 : 2,
    fontSize: 12,
    startBinding: { elementId: fromEl.id, focus: 0, gap: 4, port: startPort },
    endBinding: { elementId: toEl.id, focus: 0, gap: 4, port: endPort },
  });
}

/**
 * Converts a structured `/api/ai/generate` response into mode-aware native Velum elements.
 * - In `create` mode: builds nodes & bound connectors and runs clean layered auto-layout.
 * - In `edit` mode: preserves untouched existing element coordinates verbatim while updating
 *   modified nodes and inserting + magnetically wiring newly requested nodes/boundaries.
 */
export function applyAIGenerateResponse(
  payload: AIGenerateResponsePayload,
  existingElements: ExcalidrawElement[],
  options: {
    workspaceMode: WorkspaceTierMode;
    direction: DiagramLayoutDirection;
    roughness: RoughnessLevel;
    fillStyle: FillStyle;
    theme: 'light' | 'dark';
    anchor?: Point;
  }
): { elements: ExcalidrawElement[]; addedIds: string[] } {
  const { workspaceMode, direction, roughness, fillStyle, theme } = options;
  const anchor = options.anchor || { x: 160, y: 140 };
  const isEdit = payload.mode === 'edit' && existingElements.some((e) => !e.isDeleted);

  const removedSet = new Set(payload.removedNodeIds || []);
  const updatesById = new Map((payload.updatedNodes || []).map((u) => [u.id, u]));

  let workingElements: ExcalidrawElement[] = isEdit
    ? existingElements
        .filter((e) => !removedSet.has(e.id))
        .map((el) => {
          const upd = updatesById.get(el.id);
          if (!upd) return el;
          return {
            ...el,
            text: upd.label ?? el.text,
            subtitle: upd.subtitle ?? el.subtitle,
            description: upd.description ?? el.description,
            version: el.version + 1,
          };
        })
    : [];

  const elBySpecId = new Map<string, ExcalidrawElement>();
  for (const el of workingElements) {
    elBySpecId.set(el.id, el);
  }

  // Compute safe spawn origin beside existing nodes when editing
  let spawnOriginX = anchor.x;
  let spawnOriginY = anchor.y;
  if (isEdit && workingElements.length > 0) {
    const activeBounds = workingElements.filter((e) => !e.isDeleted).map(getNormalizedBounds);
    if (activeBounds.length > 0) {
      spawnOriginX = Math.min(...activeBounds.map((b) => b.minX)) + 180;
      spawnOriginY = Math.max(...activeBounds.map((b) => b.maxY)) + 56;
    }
  }

  const createdNodes: ExcalidrawElement[] = [];
  const boundaries: ExcalidrawElement[] = [];

  (payload.newNodes || []).forEach((spec, idx) => {
    const pal = resolvePalette(spec.colorToken, theme);
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const centerPt = {
      x: Math.round(spec.x ?? spawnOriginX + col * 240 + 95),
      y: Math.round(spec.y ?? spawnOriginY + row * 140 + 45),
    };

    if (spec.kind === 'vpc') {
      const vpc = createVpcBoundaryElement(
        { x: spec.x ?? spawnOriginX + 220, y: spec.y ?? spawnOriginY + 110 },
        theme,
        spec.label || 'VPC Boundary'
      );
      vpc.width = spec.width ?? vpc.width;
      vpc.height = spec.height ?? vpc.height;
      boundaries.push(vpc);
      elBySpecId.set(spec.id, vpc);
      return;
    }

    if (spec.kind === 'matrix' || (workspaceMode === 'workshop' && /2x2|matrix|priorit/i.test(spec.label))) {
      const mEls = createPrioritizationMatrix2x2(centerPt, theme);
      createdNodes.push(...mEls);
      elBySpecId.set(spec.id, mEls[0]);
      return;
    }

    if (spec.kind === 'checklist') {
      const baseCard = createChecklistCardElement(centerPt, theme, spec.label, 'P1');
      const card: ExcalidrawElement = {
        ...baseCard,
        checklistItems: (spec.checklistItems || ['Confirm owner', 'Ship milestone']).map((t, i) => ({
          id: `ai_chk_${Date.now()}_${i}`,
          text: t,
          checked: false,
        })),
      };
      createdNodes.push(card);
      elBySpecId.set(spec.id, card);
      return;
    }

    if (spec.kind === 'sticky' || workspaceMode === 'workshop') {
      const sticky = createSmartStickyElement(centerPt, theme, {
        text: spec.label,
        authorName: 'AI Co-Architect',
        backgroundColor: pal.bg,
        strokeColor: pal.stroke,
      });
      createdNodes.push(sticky);
      elBySpecId.set(spec.id, sticky);
      return;
    }

    if (spec.kind === 'callout') {
      const pin = createCalloutPinElement(centerPt, [...workingElements, ...createdNodes], theme, spec.label, roughness);
      createdNodes.push(pin);
      elBySpecId.set(spec.id, pin);
      return;
    }

    if (workspaceMode === 'pro' || spec.kind === 'c4' || spec.iconKey) {
      const card =
        spec.kind === 'c4' || spec.description
          ? createC4ContainerElement(centerPt, theme, {
              title: spec.label,
              subtitle: spec.subtitle || 'Service · Node',
              description: spec.description,
              healthStatus: 'production',
            })
          : buildStyledArchitectureCard(
              {
                label: spec.label,
                subtitle: spec.subtitle || '',
                iconKey:
                  spec.iconKey ||
                  (spec.kind === 'database'
                    ? 'postgres'
                    : spec.kind === 'cache'
                    ? 'redis'
                    : spec.kind === 'queue'
                    ? 'queue'
                    : spec.kind === 'gateway'
                    ? 'gateway'
                    : 'service'),
                shapeVariant: spec.kind === 'database' ? 'cylinder' : undefined,
                strokeColor: pal.stroke,
                backgroundColor: pal.bg,
                textColor: pal.text,
              },
              centerPt
            );
      if (spec.width) card.width = spec.width;
      if (spec.height) card.height = spec.height;
      createdNodes.push(card);
      elBySpecId.set(spec.id, card);
      return;
    }

    // Minimal Sketch / generic vector shape
    const shapeType = spec.kind === 'diamond' ? 'diamond' : spec.kind === 'ellipse' ? 'ellipse' : 'rectangle';
    const nodeEl = createExcalidrawElement({
      type: shapeType,
      x: centerPt.x - 86,
      y: centerPt.y - 42,
      width: spec.width ?? 172,
      height: spec.height ?? 84,
      text: spec.label,
      subtitle: spec.subtitle,
      backgroundColor: pal.bg,
      strokeColor: pal.stroke,
      textColor: pal.text,
      fillStyle,
      roughness: workspaceMode === 'sketch' ? Math.max(1, roughness) as RoughnessLevel : roughness,
      borderRadius: shapeType === 'rectangle' ? 12 : undefined,
    });
    createdNodes.push(nodeEl);
    elBySpecId.set(spec.id, nodeEl);
  });

  // Wire requested edges
  const createdEdges: ExcalidrawElement[] = [];
  for (const edge of payload.newEdges || []) {
    const fromEl = elBySpecId.get(edge.from);
    const toEl = elBySpecId.get(edge.to);
    if (!fromEl || !toEl || fromEl.id === toEl.id) continue;
    createdEdges.push(
      buildConnector(fromEl, toEl, edge, theme, roughness, workspaceMode === 'pro')
    );
  }

  // If editing an existing architecture with edges inserted between existing nodes, nudge newly inserted nodes near midpoint of connected neighbors
  if (isEdit && createdNodes.length > 0 && createdEdges.length > 0) {
    for (const newNode of createdNodes) {
      if (payload.newNodes.find((s) => elBySpecId.get(s.id)?.id === newNode.id && s.x !== undefined)) continue;
      const connectedPeers = createdEdges
        .filter((e) => e.startBinding?.elementId === newNode.id || e.endBinding?.elementId === newNode.id)
        .map((e) =>
          e.startBinding?.elementId === newNode.id ? e.endBinding?.elementId : e.startBinding?.elementId
        )
        .map((peerId) => (peerId ? workingElements.find((w) => w.id === peerId) : undefined))
        .filter((p): p is ExcalidrawElement => Boolean(p));

      if (connectedPeers.length >= 2) {
        const avgX = connectedPeers.reduce((acc, p) => acc + p.x, 0) / connectedPeers.length;
        const avgY = connectedPeers.reduce((acc, p) => acc + p.y + p.height + 46, 0) / connectedPeers.length;
        newNode.x = Math.round(avgX);
        newNode.y = Math.round(avgY);
      } else if (connectedPeers.length === 1) {
        const peer = connectedPeers[0];
        newNode.x = Math.round(peer.x + peer.width + 64);
        newNode.y = Math.round(peer.y);
      }
    }
  }

  // Auto-size VPC boundaries around newly added nodes if boundaries exist without manual dimensions
  if (boundaries.length > 0 && createdNodes.length > 0) {
    const nb = createdNodes.map(getNormalizedBounds);
    const pad = 36;
    const minX = Math.min(...nb.map((b) => b.minX)) - pad;
    const minY = Math.min(...nb.map((b) => b.minY)) - pad - 18;
    const maxX = Math.max(...nb.map((b) => b.maxX)) + pad;
    const maxY = Math.max(...nb.map((b) => b.maxY)) + pad;
    boundaries[0].x = Math.round(minX);
    boundaries[0].y = Math.round(minY);
    boundaries[0].width = Math.max(320, Math.round(maxX - minX));
    boundaries[0].height = Math.max(220, Math.round(maxY - minY));
  }

  let combined = [...boundaries, ...workingElements, ...createdNodes, ...createdEdges];

  if (!isEdit && createdNodes.length >= 2 && workspaceMode !== 'workshop') {
    combined = untangleConnectedGraph(
      combined,
      createdNodes.map((n) => n.id),
      { direction: direction === 'TD' ? 'TB' : 'LR', density: 'balanced', connectorStyle: workspaceMode === 'pro' ? 'elbow' : 'keep' }
    );
  } else {
    combined = recomputeBoundArrows(
      combined,
      new Set([...createdNodes.map((n) => n.id), ...workingElements.map((n) => n.id)])
    );
  }

  const addedIds = [...boundaries, ...createdNodes, ...createdEdges].map((e) => e.id);
  return { elements: combined, addedIds };
}

/**
 * Converts Gemini Vision Photo-to-Canvas normalized coordinates (0-100%) into
 * native, editable, magnetically bound Velum canvas elements.
 */
export function buildElementsFromPhotoAnalysis(
  payload: PhotoToCanvasPayload,
  origin: Point,
  theme: 'light' | 'dark',
  roughness: RoughnessLevel
): ExcalidrawElement[] {
  const boardW = 1040;
  const boardH = 620;
  const nodeMap = new Map<string, ExcalidrawElement>();
  const elements: ExcalidrawElement[] = [];

  for (const node of payload.nodes || []) {
    const nx = Math.round(origin.x + (Math.max(0, Math.min(92, node.xPct)) / 100) * boardW);
    const ny = Math.round(origin.y + (Math.max(0, Math.min(92, node.yPct)) / 100) * boardH);
    const nw = Math.max(120, Math.round(((node.wPct || 16) / 100) * boardW));
    const nh = Math.max(64, Math.round(((node.hPct || 12) / 100) * boardH));
    const pal = resolvePalette(node.colorToken, theme);

    let el: ExcalidrawElement;
    if (node.kind === 'vpc') {
      el = createVpcBoundaryElement({ x: nx + nw / 2, y: ny + nh / 2 }, theme, node.label);
      el.x = nx;
      el.y = ny;
      el.width = Math.max(240, nw);
      el.height = Math.max(160, nh);
    } else if (node.kind === 'sticky') {
      el = createSmartStickyElement(
        { x: nx + nw / 2, y: ny + nh / 2 },
        theme,
        { text: node.label, backgroundColor: pal.bg, strokeColor: pal.stroke }
      );
      el.x = nx;
      el.y = ny;
    } else if (node.iconKey || node.kind === 'c4' || node.kind === 'database') {
      el = buildStyledArchitectureCard(
        {
          label: node.label,
          subtitle: node.subtitle || '',
          iconKey: node.iconKey || (node.kind === 'database' ? 'postgres' : 'service'),
          shapeVariant: node.kind === 'database' ? 'cylinder' : undefined,
          strokeColor: pal.stroke,
          backgroundColor: pal.bg,
          textColor: pal.text,
          width: nw,
          height: nh,
        },
        { x: nx + nw / 2, y: ny + nh / 2 }
      );
      el.x = nx;
      el.y = ny;
    } else {
      el = createExcalidrawElement({
        type: node.kind === 'diamond' ? 'diamond' : node.kind === 'ellipse' ? 'ellipse' : 'rectangle',
        x: nx,
        y: ny,
        width: nw,
        height: nh,
        text: node.label,
        subtitle: node.subtitle,
        backgroundColor: pal.bg,
        strokeColor: pal.stroke,
        textColor: pal.text,
        fillStyle: 'solid',
        roughness,
        borderRadius: 12,
      });
    }

    nodeMap.set(node.id, el);
    elements.push(el);
  }

  for (const edge of payload.edges || []) {
    const fromEl = nodeMap.get(edge.from);
    const toEl = nodeMap.get(edge.to);
    if (!fromEl || !toEl || fromEl.id === toEl.id) continue;
    elements.push(buildConnector(fromEl, toEl, edge, theme, roughness, true));
  }

  return elements;
}

/**
 * Applies a 1-click Audit suggested fix directly onto the canvas (spawns recommended
 * mitigation node beside the flagged element & wires a bound connector) with full Undo support.
 */
export function applyAuditSuggestedFix(
  finding: AuditFinding,
  existingElements: ExcalidrawElement[],
  theme: 'light' | 'dark'
): { elements: ExcalidrawElement[]; createdIds: string[] } {
  const target = existingElements.find((e) => e.id === finding.nodeId && !e.isDeleted);
  const anchor = target
    ? { x: Math.round(target.x + target.width + 88), y: Math.round(target.y + target.height / 2) }
    : { x: 420, y: 260 };

  const fixNode = buildStyledArchitectureCard(
    {
      label: finding.addNodeLabel || finding.fixLabel,
      subtitle: finding.addNodeSubtitle || 'Audit Mitigation',
      iconKey: finding.addIconKey || 'redis',
      strokeColor: theme === 'dark' ? '#34D399' : '#059669',
      backgroundColor: theme === 'dark' ? '#064E3B' : '#ECFDF5',
      textColor: theme === 'dark' ? '#D1FAE5' : '#064E3B',
    },
    anchor
  );

  const created: ExcalidrawElement[] = [fixNode];
  if (target) {
    created.push(
      buildConnector(
        target,
        fixNode,
        {
          from: target.id,
          to: fixNode.id,
          label: finding.linkLabel || 'Mitigates',
          routing: 'elbow',
        },
        theme,
        0,
        true
      )
    );
  }

  return {
    elements: [...existingElements, ...created],
    createdIds: created.map((e) => e.id),
  };
}

/**
 * Applies Gemini Workshop Synthesis output: organizes scattered sticky notes into
 * titled affinity columns and spawns an Interactive Checklist Card of action items.
 */
export function applyWorkshopSynthesis(
  payload: WorkshopSynthesisPayload,
  existingElements: ExcalidrawElement[],
  theme: 'light' | 'dark'
): { elements: ExcalidrawElement[]; createdIds: string[] } {
  const stickies = existingElements.filter((e) => !e.isDeleted && e.type === 'sticky');
  const minX = stickies.length > 0 ? Math.min(...stickies.map((s) => s.x)) : 120;
  const minY = stickies.length > 0 ? Math.min(...stickies.map((s) => s.y)) : 140;

  const newPlacements = new Map<string, { x: number; y: number; bg?: string }>();
  const headers: ExcalidrawElement[] = [];

  (payload.clusters || []).forEach((cluster, cIdx) => {
    const colX = Math.round(minX + cIdx * 230);
    const headerEl = createExcalidrawElement({
      type: 'rectangle',
      x: colX,
      y: Math.round(minY - 56),
      width: 196,
      height: 38,
      text: cluster.title,
      strokeColor: theme === 'dark' ? '#818CF8' : '#4338CA',
      backgroundColor: theme === 'dark' ? '#1E1B4B' : '#EEF2FF',
      fillStyle: 'solid',
      roughness: 0,
      borderRadius: 10,
      fontSize: 13,
      fontWeight: 'bold',
    });
    headers.push(headerEl);

    cluster.stickyIds.forEach((sid, rIdx) => {
      newPlacements.set(sid, {
        x: colX,
        y: Math.round(minY + rIdx * 176),
        bg: cluster.color,
      });
    });
  });

  const updatedExisting = existingElements.map((el) => {
    const p = newPlacements.get(el.id);
    if (!p) return el;
    return {
      ...el,
      x: p.x,
      y: p.y,
      backgroundColor: p.bg || el.backgroundColor,
      version: el.version + 1,
    };
  });

  const checklistAnchor = {
    x: Math.round(minX + Math.max(1, (payload.clusters || []).length) * 230 + 130),
    y: Math.round(minY + 110),
  };
  const baseChecklist = createChecklistCardElement(
    checklistAnchor,
    theme,
    payload.checklistTitle || 'Workshop Action Plan',
    'P0'
  );
  const checklistCard: ExcalidrawElement = {
    ...baseChecklist,
    checklistItems: (payload.checklistItems || []).slice(0, 8).map((item, i) => ({
      id: `ws_act_${Date.now()}_${i}`,
      text: `[${item.priority}] ${item.text}`,
      checked: false,
    })),
  };

  return {
    elements: [...updatedExisting, ...headers, checklistCard],
    createdIds: [...headers.map((h) => h.id), checklistCard.id],
  };
}
