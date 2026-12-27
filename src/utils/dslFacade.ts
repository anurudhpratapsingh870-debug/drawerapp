/**
 * Unified 5-Grammar DSL + Freeform Diagram Facade
 *
 * Bridges the existing 4-grammar `architectDslEngine.ts` (cloud, flowchart, erd, sequence),
 * the new 5th `bpmnDslEngine.ts` (bpmn-diagram), and `freeformDiagramEngine.ts`
 * (freeform-diagram) under one consistent parse / validate / format / convert / override API.
 */

import { parseArchitectDsl, type ArchitectDiagramType } from './architectDslEngine.ts';
import {
  formatBpmnDsl,
  layoutBpmnDiagram,
  parseBpmnDsl,
  renderBpmnToSvg,
} from './bpmnDslEngine.ts';
import {
  parseFreeformEraserdiagram,
  renderFreeformToSvg,
  type FreeformDiagram,
  type FreeformElement,
  type FreeformShapeKind,
} from './freeformDiagramEngine.ts';

export type CanonicalDiagramType =
  | 'freeform-diagram'
  | 'cloud-architecture-diagram'
  | 'flowchart-diagram'
  | 'entity-relationship-diagram'
  | 'sequence-diagram'
  | 'bpmn-diagram';

export const RESERVED_DSL_KEYWORDS = [
  'title',
  'direction',
  'legend',
  'colorMode',
  'styleMode',
  'typeface',
  'textSize',
  'layout',
  'wrap',
  'connectorStyle',
  'notation',
  'order',
  'column',
  'actor',
  'activate',
  'deactivate',
  'else',
  'and',
  'autoNumber',
] as const;

export interface DiagramLayoutOverride {
  dx?: number;
  dy?: number;
  width?: number;
  height?: number;
  waypoints?: Array<[number, number]>;
}

export type LayoutOverridesMap = Record<string, DiagramLayoutOverride>;

export interface UnifiedDiagramDiagnostic {
  line: number;
  message: string;
  severity: 'error' | 'warning';
}

export interface UnifiedParseResult {
  ok: boolean;
  diagramType: CanonicalDiagramType;
  title?: string;
  diagnostics: UnifiedDiagramDiagnostic[];
  nodeCount: number;
  edgeCount: number;
  groupCount: number;
  parsed: unknown;
}

const ARCH_TO_CANONICAL: Record<ArchitectDiagramType, CanonicalDiagramType> = {
  cloud: 'cloud-architecture-diagram',
  flowchart: 'flowchart-diagram',
  erd: 'entity-relationship-diagram',
  sequence: 'sequence-diagram',
};

export function detectCanonicalDiagramType(source: string): CanonicalDiagramType {
  const trimmed = source.trim();
  if (/^freeform-diagram\b/i.test(trimmed) || (trimmed.startsWith('{') && trimmed.includes('"elements"'))) {
    return 'freeform-diagram';
  }
  if (
    /^layout\s+(compact|sequential)\b/im.test(trimmed) ||
    /\btype\s*:\s*(activity|event|gateway)\b/i.test(trimmed)
  ) {
    return 'bpmn-diagram';
  }
  const arch = parseArchitectDsl(trimmed);
  return ARCH_TO_CANONICAL[arch.diagramType] || 'cloud-architecture-diagram';
}

export function parseAnyDiagram(
  source: string,
  explicitType?: CanonicalDiagramType
): UnifiedParseResult {
  const diagramType = explicitType || detectCanonicalDiagramType(source);

  if (diagramType === 'freeform-diagram') {
    const res = parseFreeformEraserdiagram(source);
    const els = res.diagram?.elements || [];
    return {
      ok: res.ok,
      diagramType,
      title: res.diagram?.title,
      diagnostics: res.issues.map((i) => ({
        line: 1,
        message: `${i.path}: ${i.message}`,
        severity: i.severity,
      })),
      nodeCount: els.filter((e) => e.tag === 'Shape' || e.tag === 'Icon' || e.tag === 'Textbox').length,
      edgeCount: els.filter((e) => e.tag === 'Relationship').length,
      groupCount: els.filter((e) => e.tag === 'Group').length,
      parsed: res.diagram,
    };
  }

  if (diagramType === 'bpmn-diagram') {
    const res = parseBpmnDsl(source);
    const layout = layoutBpmnDiagram(res);
    const hasErrors = res.diagnostics.some((d) => d.severity === 'error');
    return {
      ok: !hasErrors,
      diagramType,
      title: res.title,
      diagnostics: res.diagnostics,
      nodeCount: layout.objects.length,
      edgeCount: res.connections.length,
      groupCount: layout.pools.length + layout.lanes.length,
      parsed: res,
    };
  }

  const parsed = parseArchitectDsl(source);
  const rawErrors = Array.isArray(parsed.errors) ? parsed.errors : [];
  const diagnostics: UnifiedDiagramDiagnostic[] = rawErrors.map((e) => ({
    line: e.line || 1,
    message: e.message,
    severity: /unclosed|syntax|invalid|error|missing/i.test(e.message) ? 'error' : 'warning',
  }));
  const hasErrors = diagnostics.some((d) => d.severity === 'error');
  const nodeCount =
    parsed.diagramType === 'erd'
      ? parsed.erdEntities.length
      : parsed.diagramType === 'sequence'
      ? parsed.sequenceParticipants.length
      : parsed.nodes.length;
  const edgeCount =
    parsed.diagramType === 'erd'
      ? parsed.erdRelations.length
      : parsed.diagramType === 'sequence'
      ? parsed.sequenceMessages.length
      : parsed.connections.length;

  return {
    ok: !hasErrors,
    diagramType,
    title: parsed.title || undefined,
    diagnostics,
    nodeCount,
    edgeCount,
    groupCount: parsed.groups.length,
    parsed,
  };
}

export function formatAnyDiagram(source: string, explicitType?: CanonicalDiagramType): string {
  const diagramType = explicitType || detectCanonicalDiagramType(source);
  if (diagramType === 'freeform-diagram') {
    const res = parseFreeformEraserdiagram(source);
    if (!res.diagram) return source;
    return `freeform-diagram\n\n${JSON.stringify(res.diagram, null, 2)}\n`;
  }
  if (diagramType === 'bpmn-diagram') {
    return formatBpmnDsl(source);
  }
  // Normalize whitespace & trailing newline cleanly for existing 4 DSL grammars
  return source
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .trim() + '\n';
}

const VALID_FREEFORM_SHAPE_SET = new Set<string>([
  'rectangle',
  'oval',
  'circle',
  'ellipse',
  'diamond',
  'hexagon',
  'parallelogram',
  'trapezoid',
  'triangle',
  'cylinder',
  'document',
  'star',
]);

/**
 * Converts an Architecture or Flowchart DSL diagram into an editable native
 * Freeform JSON copy while leaving the original DSL untouched.
 */
export function convertDslToFreeformDiagram(source: string): FreeformDiagram {
  const normalizedSource = source
    .replace(/\{\s*(?=[^\r\n\s}])/g, '{\n')
    .replace(/([^\r\n\s{])\s*\}/g, '$1\n}');
  const parsed = parseArchitectDsl(normalizedSource);
  const elements: FreeformElement[] = [];

  // Deterministic grid layout for groups & nodes
  const groupBounds = new Map<string, { x: number; y: number; w: number; h: number }>();
  const nodesByGroup = new Map<string, typeof parsed.nodes>();
  for (const n of parsed.nodes) {
    const gkey = n.groupId || '__root__';
    if (!nodesByGroup.has(gkey)) nodesByGroup.set(gkey, []);
    nodesByGroup.get(gkey)!.push(n);
  }

  let cursorX = 60;
  let cursorY = 60;

  for (const g of parsed.groups) {
    const children = nodesByGroup.get(g.id) || [];
    const cols = Math.max(1, Math.min(3, children.length || 1));
    const rows = Math.max(1, Math.ceil(children.length / cols));
    const gw = cols * 190 + 50;
    const gh = rows * 100 + 70;
    groupBounds.set(g.id, { x: cursorX, y: cursorY, w: gw, h: gh });
    elements.push({
      tag: 'Group',
      id: g.id,
      x: cursorX,
      y: cursorY,
      width: gw,
      height: gh,
      color: g.color || 'white',
      title: { text: g.label || g.id, icon: g.iconKey },
    });
    children.forEach((node, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const rawShape = String(node.shape || 'rectangle').toLowerCase();
      const shape: FreeformShapeKind = VALID_FREEFORM_SHAPE_SET.has(rawShape)
        ? (rawShape as FreeformShapeKind)
        : 'rectangle';
      elements.push({
        tag: 'Shape',
        id: node.id,
        shape,
        x: cursorX + 26 + col * 190,
        y: cursorY + 46 + row * 100,
        width: 156,
        height: 62,
        color: node.color || g.color || 'white',
        icon: node.iconKey,
        containerId: g.id,
        texts: [{ text: node.label || node.id }],
        link: node.link,
      });
    });
    cursorX += gw + 64;
  }

  // Root (ungrouped) nodes
  const rootNodes = nodesByGroup.get('__root__') || [];
  rootNodes.forEach((node, idx) => {
    const rawShape = String(node.shape || 'rectangle').toLowerCase();
    const shape: FreeformShapeKind = VALID_FREEFORM_SHAPE_SET.has(rawShape)
      ? (rawShape as FreeformShapeKind)
      : 'rectangle';
    elements.push({
      tag: 'Shape',
      id: node.id,
      shape,
      x: cursorX + (idx % 3) * 190,
      y: cursorY + Math.floor(idx / 3) * 100,
      width: 156,
      height: 62,
      color: node.color || 'white',
      icon: node.iconKey,
      texts: [{ text: node.label || node.id }],
      link: node.link,
    });
  });

  // Relationships
  for (const conn of parsed.connections) {
    elements.push({
      tag: 'Relationship',
      id: conn.id,
      from: conn.from,
      to: conn.to,
      label: conn.label || undefined,
      color: conn.color || undefined,
      startArrowhead: conn.operator.includes('<') ? 'arrow' : null,
      endArrowhead: conn.operator.includes('>') ? 'arrow' : null,
      lineStyle: conn.operator.includes('--') ? 'dashed' : 'solid',
      connectorStyle: conn.connectorStyle || parsed.connectorStyle || 'elbow',
    });
  }

  return {
    title: parsed.title || 'Converted Diagram',
    elements,
  };
}

/**
 * Reconciles drag-drop layout overrides across DSL re-parses, preserving
 * manual adjustments for surviving node/edge IDs and pruning deleted ones.
 */
export function reconcileLayoutOverrides(
  previous: LayoutOverridesMap,
  activeIds: Iterable<string>
): LayoutOverridesMap {
  const valid = new Set(activeIds);
  const next: LayoutOverridesMap = {};
  for (const [key, val] of Object.entries(previous || {})) {
    if (valid.has(key) && val && typeof val === 'object') {
      next[key] = { ...val };
    }
  }
  return next;
}

export function resetLayoutOverrides(): LayoutOverridesMap {
  return {};
}

/**
 * Renders either Freeform JSON, BPMN DSL, or converted Architecture/Flowchart DSL
 * deterministically to SVG markup (used by POST /api/render/elements).
 */
export function renderDiagramToSvg(
  diagramType: CanonicalDiagramType,
  input: { code?: string; freeformDiagram?: FreeformDiagram; theme?: 'light' | 'dark'; background?: boolean }
): string {
  if (diagramType === 'freeform-diagram' && input.freeformDiagram) {
    return renderFreeformToSvg(input.freeformDiagram, {
      theme: input.theme,
      background: input.background,
    });
  }
  if (diagramType === 'bpmn-diagram' && input.code) {
    return renderBpmnToSvg(parseBpmnDsl(input.code), { theme: input.theme });
  }
  if (input.code) {
    const ff = convertDslToFreeformDiagram(input.code);
    return renderFreeformToSvg(ff, { theme: input.theme, background: input.background });
  }
  return renderFreeformToSvg({ title: 'Empty Diagram', elements: [] }, { theme: input.theme });
}
