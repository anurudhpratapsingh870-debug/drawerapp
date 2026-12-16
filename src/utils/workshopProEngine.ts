/**
 * Layer 3: Velum Workshop Pro Engine
 * Powers FigJam+ capabilities:
 * 1. Expanded Shape Library (Basic, Flowchart, Cloud/Infra AWS/Azure/K8s/GCP)
 * 2. Structured Mind Map Tree (Collapse/Expand subtrees, Auto-rebalance, Text-to-Mindmap)
 * 3. Native Code Block Factory & Multi-language Syntax Tokenizer
 * 4. Rich Table Engine (CSV Import/Export, Sort, Filter, Merge/Split, Cell Styles, Column Resize)
 * 5. Interactive Poll, Project Tracker, Washi Tape, Media Card & Face Stamp Widgets
 * 6. Deterministic Workshop AI Assist (always returns previewable proposals before apply)
 */

import type {
  ExcalidrawElement,
  Point,
  ShapeVariant,
  TableCellStyle,
  TableData,
} from '../types/excalidraw.ts';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine.ts';
import { recomputeBoundArrows } from './excalidrawGeometry.ts';

export type WorkshopShapeCategory = 'Basic' | 'Flowchart' | 'Tech Cloud';

export interface WorkshopShapeSpec {
  id: string;
  label: string;
  category: WorkshopShapeCategory;
  type: 'rectangle' | 'ellipse' | 'diamond';
  shapeVariant?: ShapeVariant;
  borderRadius?: number;
  width: number;
  height: number;
  defaultText: string;
  keywords: string;
  badgeTag?: string;
}

export const WORKSHOP_SHAPE_LIBRARY: WorkshopShapeSpec[] = [
  // Basic Shapes
  { id: 'ws-square', label: 'Square', category: 'Basic', type: 'rectangle', borderRadius: 4, width: 140, height: 140, defaultText: 'Idea', keywords: 'square box rect' },
  { id: 'ws-rounded', label: 'Rounded Box', category: 'Basic', type: 'rectangle', borderRadius: 16, width: 172, height: 84, defaultText: 'Step', keywords: 'rounded rectangle card' },
  { id: 'ws-pill', label: 'Pill', category: 'Basic', type: 'rectangle', borderRadius: 999, width: 168, height: 56, defaultText: 'Start / End', keywords: 'pill capsule stadium oval' },
  { id: 'ws-circle', label: 'Circle', category: 'Basic', type: 'ellipse', width: 136, height: 136, defaultText: 'Node', keywords: 'circle ellipse orb' },
  { id: 'ws-diamond', label: 'Diamond', category: 'Basic', type: 'diamond', width: 150, height: 112, defaultText: 'Decision?', keywords: 'diamond decision branch' },
  { id: 'ws-triangle', label: 'Triangle', category: 'Basic', type: 'rectangle', shapeVariant: 'triangle', width: 138, height: 116, defaultText: 'Alert', keywords: 'triangle delta' },
  { id: 'ws-pentagon', label: 'Pentagon', category: 'Basic', type: 'rectangle', shapeVariant: 'pentagon', width: 142, height: 132, defaultText: 'Milestone', keywords: 'pentagon polygon' },
  { id: 'ws-octagon', label: 'Octagon', category: 'Basic', type: 'rectangle', shapeVariant: 'octagon', width: 142, height: 132, defaultText: 'Stop / Gate', keywords: 'octagon stop polygon' },
  { id: 'ws-star', label: 'Star', category: 'Basic', type: 'rectangle', shapeVariant: 'star', width: 138, height: 132, defaultText: 'Highlight', keywords: 'star favorite highlight' },
  { id: 'ws-chevron', label: 'Chevron', category: 'Basic', type: 'rectangle', shapeVariant: 'chevron', width: 176, height: 86, defaultText: 'Phase', keywords: 'chevron arrow stage' },
  { id: 'ws-plus', label: 'Plus', category: 'Basic', type: 'rectangle', shapeVariant: 'plus-cross', width: 120, height: 120, defaultText: 'Add', keywords: 'plus cross medical' },
  { id: 'ws-speech', label: 'Speech Bubble', category: 'Basic', type: 'rectangle', shapeVariant: 'speech-bubble', width: 192, height: 108, defaultText: 'Note...', keywords: 'speech bubble chat callout' },
  { id: 'ws-callout-arrow', label: 'Callout Arrow', category: 'Basic', type: 'rectangle', shapeVariant: 'callout-arrow', width: 184, height: 92, defaultText: 'Look here', keywords: 'callout arrow pointer' },

  // Flowchart Shapes
  { id: 'ws-io', label: 'Parallelogram I/O', category: 'Flowchart', type: 'rectangle', shapeVariant: 'parallelogram', width: 176, height: 78, defaultText: 'Data I/O', keywords: 'parallelogram input output data' },
  { id: 'ws-cylinder', label: 'Database', category: 'Flowchart', type: 'rectangle', shapeVariant: 'cylinder', width: 148, height: 98, defaultText: 'Database', keywords: 'cylinder db storage' },
  { id: 'ws-doc', label: 'Document', category: 'Flowchart', type: 'rectangle', shapeVariant: 'document', width: 160, height: 92, defaultText: 'Spec Doc', keywords: 'document paper' },
  { id: 'ws-multidoc', label: 'Multi-Doc', category: 'Flowchart', type: 'rectangle', shapeVariant: 'multi-document', width: 168, height: 102, defaultText: 'Logs / Docs', keywords: 'multiple documents batch' },
  { id: 'ws-folder', label: 'Folder', category: 'Flowchart', type: 'rectangle', shapeVariant: 'folder', width: 164, height: 106, defaultText: 'Assets', keywords: 'folder directory package' },
  { id: 'ws-predef', label: 'Predefined', category: 'Flowchart', type: 'rectangle', shapeVariant: 'predefined-process', width: 176, height: 84, defaultText: 'Subroutine', keywords: 'predefined process module' },
  { id: 'ws-shield', label: 'Shield / Guard', category: 'Flowchart', type: 'rectangle', shapeVariant: 'shield', width: 144, height: 126, defaultText: 'Auth Gate', keywords: 'shield security auth' },
  { id: 'ws-trapezoid', label: 'Manual Op', category: 'Flowchart', type: 'rectangle', shapeVariant: 'trapezoid', width: 172, height: 82, defaultText: 'Manual Check', keywords: 'trapezoid manual operation' },
  { id: 'ws-manual-input', label: 'Manual Input', category: 'Flowchart', type: 'rectangle', shapeVariant: 'manual-input', width: 172, height: 86, defaultText: 'User Input', keywords: 'manual input keyboard' },
  { id: 'ws-hexagon', label: 'Hexagon Prep', category: 'Flowchart', type: 'rectangle', shapeVariant: 'hexagon', width: 168, height: 92, defaultText: 'Prepare', keywords: 'hexagon service prep' },
  { id: 'ws-storage', label: 'Internal Store', category: 'Flowchart', type: 'rectangle', shapeVariant: 'internal-storage', width: 158, height: 102, defaultText: 'Memory Cache', keywords: 'internal storage cache' },
  { id: 'ws-summing', label: 'Summing Gate', category: 'Flowchart', type: 'rectangle', shapeVariant: 'summing-junction', width: 110, height: 110, defaultText: '+', keywords: 'summing junction merge' },

  // Technical Cloud / Infra Packs
  { id: 'ws-aws', label: 'AWS Node', category: 'Tech Cloud', type: 'rectangle', shapeVariant: 'tech-aws', borderRadius: 12, width: 184, height: 90, defaultText: 'AWS Lambda', keywords: 'aws amazon cloud lambda s3', badgeTag: 'AWS' },
  { id: 'ws-azure', label: 'Azure Node', category: 'Tech Cloud', type: 'rectangle', shapeVariant: 'tech-azure', borderRadius: 12, width: 184, height: 90, defaultText: 'Azure App', keywords: 'azure microsoft cloud', badgeTag: 'AZURE' },
  { id: 'ws-k8s', label: 'Kubernetes', category: 'Tech Cloud', type: 'rectangle', shapeVariant: 'tech-k8s', borderRadius: 12, width: 184, height: 90, defaultText: 'K8s Cluster', keywords: 'kubernetes k8s pod cluster', badgeTag: 'K8S' },
  { id: 'ws-gcp', label: 'GCP Node', category: 'Tech Cloud', type: 'rectangle', shapeVariant: 'tech-gcp', borderRadius: 12, width: 184, height: 90, defaultText: 'Cloud Run', keywords: 'gcp google cloud run bigquery', badgeTag: 'GCP' },
];

export function createWorkshopShapeElement(
  spec: WorkshopShapeSpec,
  center: Point,
  theme: 'light' | 'dark'
): ExcalidrawElement {
  const isTech = spec.category === 'Tech Cloud';
  const colorMap: Record<string, { stroke: string; fill: string }> = {
    'tech-aws': { stroke: '#EA580C', fill: theme === 'dark' ? '#361D0E' : '#FFF7ED' },
    'tech-azure': { stroke: '#0284C7', fill: theme === 'dark' ? '#0C2D48' : '#E0F2FE' },
    'tech-k8s': { stroke: '#2563EB', fill: theme === 'dark' ? '#172554' : '#EFF6FF' },
    'tech-gcp': { stroke: '#16A34A', fill: theme === 'dark' ? '#0B2E1A' : '#DCFCE7' },
  };
  const palette = spec.shapeVariant && colorMap[spec.shapeVariant]
    ? colorMap[spec.shapeVariant]
    : spec.category === 'Flowchart'
    ? { stroke: theme === 'dark' ? '#818CF8' : '#4338CA', fill: theme === 'dark' ? '#1E1B4B' : '#EEF2FF' }
    : { stroke: theme === 'dark' ? '#94A3B8' : '#334155', fill: theme === 'dark' ? '#1E293B' : '#FFFFFF' };

  return createExcalidrawElement({
    type: spec.type,
    x: Math.round(center.x - spec.width / 2),
    y: Math.round(center.y - spec.height / 2),
    width: spec.width,
    height: spec.height,
    strokeColor: palette.stroke,
    backgroundColor: palette.fill,
    fillStyle: 'solid',
    strokeWidth: 2,
    roughness: 0,
    borderRadius: spec.borderRadius ?? 12,
    shapeVariant: spec.shapeVariant,
    fontSize: isTech ? 14 : 15,
    fontFamily: 2,
    text: spec.defaultText,
    subtitle: isTech ? spec.badgeTag : undefined,
    iconKey:
      spec.shapeVariant === 'tech-k8s'
        ? 'k8s'
        : spec.shapeVariant === 'tech-aws'
        ? 'lambda'
        : spec.shapeVariant === 'tech-azure' || spec.shapeVariant === 'tech-gcp'
        ? 'cloud'
        : undefined,
  });
}

// =============================================================================
// 2. STRUCTURED MIND MAP ENGINE
// =============================================================================

const MINDMAP_BRANCH_PALETTES_LIGHT = [
  { stroke: '#4F46E5', fill: '#EEF2FF' },
  { stroke: '#059669', fill: '#D1FAE5' },
  { stroke: '#D97706', fill: '#FEF3C7' },
  { stroke: '#DB2777', fill: '#FCE7F3' },
  { stroke: '#0284C7', fill: '#E0F2FE' },
];

const MINDMAP_BRANCH_PALETTES_DARK = [
  { stroke: '#818CF8', fill: '#1E1B4B' },
  { stroke: '#34D399', fill: '#063729' },
  { stroke: '#FBBF24', fill: '#3F2305' },
  { stroke: '#F472B6', fill: '#4A1230' },
  { stroke: '#38BDF8', fill: '#0C2D48' },
];

export function getMindMapDescendantIds(
  elements: ExcalidrawElement[],
  parentId: string
): Set<string> {
  const result = new Set<string>();
  const queue = [parentId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const el of elements) {
      if (!el.isDeleted && el.mindmapParentId === cur && !result.has(el.id)) {
        result.add(el.id);
        queue.push(el.id);
      }
    }
  }
  return result;
}

export function findMindMapRootId(elements: ExcalidrawElement[], nodeId: string): string {
  const byId = new Map(elements.map((e) => [e.id, e]));
  let cur = byId.get(nodeId);
  const seen = new Set<string>();
  while (cur && cur.mindmapParentId && !seen.has(cur.id)) {
    seen.add(cur.id);
    const parent = byId.get(cur.mindmapParentId);
    if (!parent || parent.isDeleted) break;
    cur = parent;
  }
  return cur?.id || nodeId;
}

export function toggleMindMapCollapse(
  elements: ExcalidrawElement[],
  nodeId: string
): { elements: ExcalidrawElement[]; collapsed: boolean; affectedCount: number } {
  const target = elements.find((e) => e.id === nodeId && !e.isDeleted);
  if (!target) return { elements, collapsed: false, affectedCount: 0 };

  const descendants = getMindMapDescendantIds(elements, nodeId);
  if (descendants.size === 0) {
    return { elements, collapsed: Boolean(target.mindmapCollapsed), affectedCount: 0 };
  }

  const nextCollapsed = !target.mindmapCollapsed;
  // Also respect any collapsed sub-branches inside descendants when expanding
  const hiddenByChildCollapse = new Set<string>();
  if (!nextCollapsed) {
    for (const descId of descendants) {
      const desc = elements.find((e) => e.id === descId);
      if (desc?.mindmapCollapsed) {
        for (const sub of getMindMapDescendantIds(elements, descId)) {
          hiddenByChildCollapse.add(sub);
        }
      }
    }
  }

  const nextElements = elements.map((el) => {
    if (el.id === nodeId) {
      return { ...el, mindmapCollapsed: nextCollapsed, version: el.version + 1 };
    }
    if (descendants.has(el.id)) {
      const shouldHide = nextCollapsed || hiddenByChildCollapse.has(el.id);
      return { ...el, isHidden: shouldHide, version: el.version + 1 };
    }
    if ((el.type === 'arrow' || el.type === 'line') && el.endBinding?.elementId && descendants.has(el.endBinding.elementId)) {
      const shouldHide = nextCollapsed || hiddenByChildCollapse.has(el.endBinding.elementId);
      return { ...el, isHidden: shouldHide, version: el.version + 1 };
    }
    return el;
  });

  return { elements: nextElements, collapsed: nextCollapsed, affectedCount: descendants.size };
}

export function rebalanceMindMapTree(
  elements: ExcalidrawElement[],
  anyNodeId: string
): ExcalidrawElement[] {
  const rootId = findMindMapRootId(elements, anyNodeId);
  const byId = new Map(elements.filter((e) => !e.isDeleted).map((e) => [e.id, e]));
  const root = byId.get(rootId);
  if (!root) return elements;

  const childrenMap = new Map<string, ExcalidrawElement[]>();
  for (const el of byId.values()) {
    if (el.mindmapParentId && !el.isHidden) {
      const arr = childrenMap.get(el.mindmapParentId) || [];
      arr.push(el);
      childrenMap.set(el.mindmapParentId, arr);
    }
  }
  for (const arr of childrenMap.values()) {
    arr.sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  }

  const subtreeH = new Map<string, number>();
  const gapY = 22;
  const gapX = 96;

  function measureSubtree(id: string): number {
    const node = byId.get(id);
    if (!node) return 0;
    const kids = node.mindmapCollapsed ? [] : childrenMap.get(id) || [];
    const ownH = Math.abs(node.height);
    if (kids.length === 0) {
      subtreeH.set(id, ownH);
      return ownH;
    }
    const kidsH =
      kids.reduce((sum, k) => sum + measureSubtree(k.id), 0) + gapY * (kids.length - 1);
    const total = Math.max(ownH, kidsH);
    subtreeH.set(id, total);
    return total;
  }

  measureSubtree(rootId);

  const nextPos = new Map<string, { x: number; y: number }>();
  const rootB = getNormalizedBounds(root);
  const rootSubH = subtreeH.get(rootId) || rootB.height;

  function placeNode(id: string, x: number, topY: number, slotH: number) {
    const node = byId.get(id);
    if (!node) return;
    const h = Math.abs(node.height);
    const w = Math.abs(node.width);
    const nodeY = Math.round(topY + (slotH - h) / 2);
    nextPos.set(id, { x: Math.round(x), y: nodeY });

    const kids = node.mindmapCollapsed ? [] : childrenMap.get(id) || [];
    if (kids.length === 0) return;

    const totalKidsH =
      kids.reduce((s, k) => s + (subtreeH.get(k.id) || Math.abs(k.height)), 0) +
      gapY * (kids.length - 1);
    let cursorY = topY + (slotH - totalKidsH) / 2;
    for (const kid of kids) {
      const kh = subtreeH.get(kid.id) || Math.abs(kid.height);
      placeNode(kid.id, x + w + gapX, cursorY, kh);
      cursorY += kh + gapY;
    }
  }

  placeNode(rootId, root.x, rootB.centerY - rootSubH / 2, rootSubH);

  const movedIds = new Set(nextPos.keys());
  const moved = elements.map((el) => {
    const p = nextPos.get(el.id);
    if (!p) return el;
    return { ...el, x: p.x, y: p.y, version: el.version + 1 };
  });

  return recomputeBoundArrows(moved, movedIds);
}

export function createMindMapStarterTree(
  center: Point,
  theme: 'light' | 'dark',
  rootTitle = 'Central Topic',
  branches: string[] = ['User Goals', 'Key Risks', 'Next Milestones']
): ExcalidrawElement[] {
  const palettes = theme === 'dark' ? MINDMAP_BRANCH_PALETTES_DARK : MINDMAP_BRANCH_PALETTES_LIGHT;
  const root = createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - 240),
    y: Math.round(center.y - 38),
    width: 204,
    height: 76,
    strokeColor: palettes[0].stroke,
    backgroundColor: palettes[0].fill,
    fillStyle: 'solid',
    strokeWidth: 2.5,
    roughness: 0,
    borderRadius: 18,
    shadow: 'lifted',
    fontSize: 16,
    fontWeight: 'bold',
    text: rootTitle,
  });

  const nodes: ExcalidrawElement[] = [root];
  const edges: ExcalidrawElement[] = [];

  branches.forEach((label, idx) => {
    const pal = palettes[(idx + 1) % palettes.length];
    const child = createExcalidrawElement({
      type: 'rectangle',
      x: root.x + root.width + 96,
      y: root.y + idx * 80,
      width: 186,
      height: 54,
      strokeColor: pal.stroke,
      backgroundColor: pal.fill,
      fillStyle: 'solid',
      strokeWidth: 2,
      roughness: 0,
      borderRadius: 12,
      shadow: 'subtle',
      fontSize: 14,
      text: label,
      mindmapParentId: root.id,
      mindmapColor: pal.stroke,
    });
    nodes.push(child);
    edges.push(
      createExcalidrawElement({
        type: 'arrow',
        x: root.x + root.width,
        y: root.y + root.height / 2,
        width: child.x - (root.x + root.width),
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: child.x - (root.x + root.width), y: 0 },
        ],
        strokeColor: pal.stroke,
        strokeWidth: 2.25,
        roughness: 0,
        arrowRouting: 'curved',
        endArrowhead: 'arrow',
        startBinding: { elementId: root.id, focus: 0, gap: 6, port: 'right' },
        endBinding: { elementId: child.id, focus: 0, gap: 6, port: 'left' },
      })
    );
  });

  return rebalanceMindMapTree([...nodes, ...edges], root.id);
}

export function parseTextOutlineToMindMap(
  outline: string,
  center: Point,
  theme: 'light' | 'dark'
): ExcalidrawElement[] {
  const lines = outline
    .split(/\r?\n/)
    .map((raw) => {
      const indentMatch = raw.match(/^(\s*)/);
      const spaces = indentMatch ? indentMatch[1].replace(/\t/g, '  ').length : 0;
      const text = raw.trim().replace(/^([-*•+]|\d+[.)])\s+/, '').trim();
      return { level: Math.floor(spaces / 2), text };
    })
    .filter((item) => item.text.length > 0);

  if (lines.length === 0) return createMindMapStarterTree(center, theme);
  const palettes = theme === 'dark' ? MINDMAP_BRANCH_PALETTES_DARK : MINDMAP_BRANCH_PALETTES_LIGHT;

  const minLevel = lines[0].level;
  const root = createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - 240),
    y: Math.round(center.y - 36),
    width: 210,
    height: 72,
    strokeColor: palettes[0].stroke,
    backgroundColor: palettes[0].fill,
    fillStyle: 'solid',
    strokeWidth: 2.5,
    roughness: 0,
    borderRadius: 18,
    shadow: 'lifted',
    fontSize: 16,
    fontWeight: 'bold',
    text: lines[0].text,
  });

  const nodes: ExcalidrawElement[] = [root];
  const edges: ExcalidrawElement[] = [];
  const stack: Array<{ level: number; el: ExcalidrawElement; branchIdx: number }> = [
    { level: minLevel, el: root, branchIdx: 0 },
  ];

  let topBranchCounter = 0;
  for (let i = 1; i < Math.min(lines.length, 32); i++) {
    const item = lines[i];
    const effectiveLevel = Math.max(minLevel + 1, item.level === minLevel ? minLevel + 1 : item.level);
    while (stack.length > 1 && stack[stack.length - 1].level >= effectiveLevel) {
      stack.pop();
    }
    const parentEntry = stack[stack.length - 1];
    const branchIdx =
      parentEntry.el.id === root.id ? ++topBranchCounter : parentEntry.branchIdx;
    const pal = palettes[branchIdx % palettes.length];

    const child = createExcalidrawElement({
      type: 'rectangle',
      x: parentEntry.el.x + 260,
      y: parentEntry.el.y + i * 64,
      width: 184,
      height: 50,
      strokeColor: pal.stroke,
      backgroundColor: pal.fill,
      fillStyle: 'solid',
      strokeWidth: 2,
      roughness: 0,
      borderRadius: 12,
      shadow: 'subtle',
      fontSize: 13.5,
      text: item.text,
      mindmapParentId: parentEntry.el.id,
      mindmapColor: pal.stroke,
    });
    nodes.push(child);
    edges.push(
      createExcalidrawElement({
        type: 'arrow',
        x: parentEntry.el.x + parentEntry.el.width,
        y: parentEntry.el.y + parentEntry.el.height / 2,
        width: 96,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 96, y: 0 },
        ],
        strokeColor: pal.stroke,
        strokeWidth: 2,
        roughness: 0,
        arrowRouting: 'curved',
        endArrowhead: 'arrow',
        startBinding: { elementId: parentEntry.el.id, focus: 0, gap: 6, port: 'right' },
        endBinding: { elementId: child.id, focus: 0, gap: 6, port: 'left' },
      })
    );
    stack.push({ level: effectiveLevel, el: child, branchIdx });
  }

  return rebalanceMindMapTree([...nodes, ...edges], root.id);
}

// =============================================================================
// 3. NATIVE CODE BLOCK & SYNTAX TOKENIZER
// =============================================================================

export type CodeTokenKind = 'keyword' | 'string' | 'number' | 'comment' | 'plain';

export interface CodeToken {
  text: string;
  kind: CodeTokenKind;
}

const CODE_KEYWORDS = new Set([
  'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'async', 'await',
  'if', 'else', 'for', 'while', 'switch', 'case', 'try', 'catch', 'interface', 'type',
  'class', 'extends', 'new', 'true', 'false', 'null', 'undefined', 'def', 'in', 'not',
  'select', 'from', 'where', 'join', 'on', 'group', 'order', 'by', 'limit', 'insert',
  'into', 'values', 'update', 'set', 'create', 'table', 'primary', 'key',
]);

export function tokenizeCodeLine(line: string): CodeToken[] {
  const commentMatch = line.match(/^(\s*)(\/\/.*|#.*|--.*)$/);
  if (commentMatch) {
    return [{ text: line, kind: 'comment' }];
  }

  const tokens: CodeToken[] = [];
  const regex = /(".*?"|'.*?'|`.*?`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|\s+|[^\s"'\w]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    const val = match[0];
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'")) ||
      (val.startsWith('`') && val.endsWith('`'))
    ) {
      tokens.push({ text: val, kind: 'string' });
    } else if (/^\d/.test(val)) {
      tokens.push({ text: val, kind: 'number' });
    } else if (CODE_KEYWORDS.has(val.toLowerCase()) && (CODE_KEYWORDS.has(val) || /^[A-Z]+$/.test(val))) {
      tokens.push({ text: val, kind: 'keyword' });
    } else {
      tokens.push({ text: val, kind: 'plain' });
    }
  }
  return tokens;
}

export function createCodeBlockElement(
  center: Point,
  language: ExcalidrawElement['codeLanguage'] = 'typescript',
  code = `export async function syncBoard(boardId: string) {\n  const res = await fetch(\`/api/v1/boards/\${boardId}\`);\n  return res.json(); // live board snapshot\n}`
): ExcalidrawElement {
  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - 246),
    y: Math.round(center.y - 105),
    width: 492,
    height: 210,
    strokeColor: '#334155',
    backgroundColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 12,
    shadow: 'lifted',
    shapeVariant: 'code-block',
    codeLanguage: language,
    fontFamily: 3,
    fontSize: 12.5,
    textColor: '#E2E8F0',
    text: code,
  });
}

// =============================================================================
// 4. ADVANCED TABLE ENGINE (CSV, SORT, FILTER, MERGE, CELL STYLES, RESIZE)
// =============================================================================

export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvToTableData(csvText: string): TableData {
  const lines = csvText
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { rows: [['Column A', 'Column B'], ['Item 1', 'Value 1']], headerRow: true };
  }
  const parsed = lines.slice(0, 24).map((l) =>
    l.includes('\t') ? l.split('\t').map((c) => c.trim()) : parseCsvLine(l)
  );
  const maxCols = Math.max(2, ...parsed.map((r) => r.length));
  const rows = parsed.map((r) => {
    const next = [...r];
    while (next.length < maxCols) next.push('');
    return next.slice(0, maxCols);
  });
  return { rows, headerRow: true };
}

export function exportTableDataToCsv(
  tableData: TableData,
  rowIndices?: number[],
  colIndices?: number[]
): string {
  const rIdxs = rowIndices && rowIndices.length > 0 ? rowIndices : tableData.rows.map((_, i) => i);
  const colCount = tableData.rows[0]?.length || 0;
  const cIdxs = colIndices && colIndices.length > 0 ? colIndices : Array.from({ length: colCount }, (_, i) => i);

  const escape = (val: string) => {
    if (/[,"\n]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };
  return rIdxs
    .filter((r) => r >= 0 && r < tableData.rows.length)
    .map((r) => cIdxs.map((c) => escape(tableData.rows[r]?.[c] ?? '')).join(','))
    .join('\n');
}

export function sortTableDataByColumn(
  tableData: TableData,
  colIdx: number,
  dir: 'asc' | 'desc' = 'asc'
): TableData {
  if (tableData.rows.length <= 1) return tableData;
  const hasHeader = tableData.headerRow !== false;
  const header = hasHeader ? [tableData.rows[0]] : [];
  const body = hasHeader ? tableData.rows.slice(1) : [...tableData.rows];
  body.sort((a, b) => {
    const va = (a[colIdx] || '').trim();
    const vb = (b[colIdx] || '').trim();
    const na = Number(va);
    const nb = Number(vb);
    const cmp =
      va !== '' && vb !== '' && !Number.isNaN(na) && !Number.isNaN(nb)
        ? na - nb
        : va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' });
    return dir === 'asc' ? cmp : -cmp;
  });
  return {
    ...tableData,
    rows: [...header, ...body],
    sortCol: colIdx,
    sortDir: dir,
  };
}

export function filterTableData(tableData: TableData, query: string): number[] {
  const q = query.trim().toLowerCase();
  if (!q) return tableData.rows.map((_, idx) => idx);
  return tableData.rows
    .map((row, idx) => ({ row, idx }))
    .filter(({ row, idx }) => (idx === 0 && tableData.headerRow) || row.some((c) => c.toLowerCase().includes(q)))
    .map(({ idx }) => idx);
}

export function setTableCellStyle(
  tableData: TableData,
  row: number,
  col: number,
  patch: Partial<TableCellStyle>
): TableData {
  const key = `${row}:${col}`;
  const current = tableData.cellStyles?.[key] || {};
  return {
    ...tableData,
    cellStyles: {
      ...(tableData.cellStyles || {}),
      [key]: { ...current, ...patch },
    },
  };
}

export function mergeTableCellRange(
  tableData: TableData,
  r1: number,
  c1: number,
  r2: number,
  c2: number
): TableData {
  const minR = Math.max(0, Math.min(r1, r2));
  const maxR = Math.min(tableData.rows.length - 1, Math.max(r1, r2));
  const minC = Math.max(0, Math.min(c1, c2));
  const maxC = Math.min((tableData.rows[0]?.length || 1) - 1, Math.max(c1, c2));
  if (minR === maxR && minC === maxC) return tableData;

  const cleaned = (tableData.mergedCells || []).filter(
    (m) => m.r + m.rowSpan - 1 < minR || m.r > maxR || m.c + m.colSpan - 1 < minC || m.c > maxC
  );
  cleaned.push({
    r: minR,
    c: minC,
    rowSpan: maxR - minR + 1,
    colSpan: maxC - minC + 1,
  });
  return { ...tableData, mergedCells: cleaned };
}

export function computeTableColumnWidths(tableData: TableData, totalWidth: number): number[] {
  const cols = Math.max(1, tableData.rows[0]?.length || 1);
  if (tableData.colWidths && tableData.colWidths.length === cols) {
    const sum = tableData.colWidths.reduce((a, b) => a + b, 0) || totalWidth;
    return tableData.colWidths.map((w) => (w / sum) * totalWidth);
  }
  return Array.from({ length: cols }, () => totalWidth / cols);
}

export function createWorkshopTableElement(
  center: Point,
  rows: string[][],
  theme: 'light' | 'dark'
): ExcalidrawElement {
  const safeRows = rows.length > 0 ? rows : [['Column A', 'Column B'], ['Item 1', 'Value 1']];
  const colCount = Math.max(2, ...safeRows.map((r) => r.length));
  const normalizedRows = safeRows.map((r) => {
    const next = [...r];
    while (next.length < colCount) next.push('');
    return next.slice(0, colCount);
  });
  const width = Math.min(760, Math.max(440, colCount * 136));
  const height = Math.min(540, Math.max(168, normalizedRows.length * 42 + 24));
  return createExcalidrawElement({
    type: 'table',
    x: Math.round(center.x - width / 2),
    y: Math.round(center.y - height / 2),
    width,
    height,
    strokeColor: theme === 'dark' ? '#94A3B8' : '#1E293B',
    backgroundColor: theme === 'dark' ? '#121620' : '#FFFFFF',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    tableData: { rows: normalizedRows, headerRow: true },
  });
}

// =============================================================================
// 5. LIVE POLL, PROJECT TRACKER, WASHI TAPE, MEDIA CARD & FACE STAMP
// =============================================================================

export function createLivePollElement(
  center: Point,
  theme: 'light' | 'dark',
  question = 'Which initiative ships first next sprint?',
  options: string[] = ['Live Poll & Audio Facilitation', 'Mind Map Subtree Collapse', 'CSV Table & Formulas']
): ExcalidrawElement {
  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - 165),
    y: Math.round(center.y - 110),
    width: 330,
    height: 224,
    strokeColor: theme === 'dark' ? '#818CF8' : '#4F46E5',
    backgroundColor: theme === 'dark' ? '#131826' : '#FFFFFF',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 14,
    shadow: 'lifted',
    shapeVariant: 'live-poll',
    text: question,
    pollData: {
      question,
      allowMultiple: false,
      closed: false,
      options: options.map((label, idx) => ({
        id: `opt_${idx + 1}`,
        label,
        votes: idx === 0 ? 2 : idx === 1 ? 1 : 0,
        voterIds: [],
      })),
    },
  });
}

export function castPollVote(
  elements: ExcalidrawElement[],
  pollId: string,
  optionId: string,
  voterId = 'local_user'
): ExcalidrawElement[] {
  return elements.map((el) => {
    if (el.id !== pollId || !el.pollData || el.pollData.closed) return el;
    const allowMultiple = Boolean(el.pollData.allowMultiple);
    const nextOptions = el.pollData.options.map((opt) => {
      const voters = new Set(opt.voterIds || []);
      if (opt.id === optionId) {
        if (voters.has(voterId)) {
          voters.delete(voterId);
        } else {
          voters.add(voterId);
        }
      } else if (!allowMultiple && voters.has(voterId)) {
        voters.delete(voterId);
      }
      const baseVotes = Math.max(0, opt.votes - (opt.voterIds?.length || 0));
      return {
        ...opt,
        voterIds: Array.from(voters),
        votes: baseVotes + voters.size,
      };
    });
    return {
      ...el,
      pollData: { ...el.pollData, options: nextOptions },
      version: el.version + 1,
    };
  });
}

export function createProjectTrackerElement(
  center: Point,
  theme: 'light' | 'dark'
): ExcalidrawElement {
  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - 195),
    y: Math.round(center.y - 108),
    width: 390,
    height: 216,
    strokeColor: theme === 'dark' ? '#34D399' : '#059669',
    backgroundColor: theme === 'dark' ? '#111827' : '#FFFFFF',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 14,
    shadow: 'lifted',
    shapeVariant: 'project-tracker',
    text: 'Sprint Delivery Tracker',
    trackerData: {
      title: 'Sprint Delivery Tracker',
      items: [
        { id: 't1', task: 'Finalize workshop facilitation flow', owner: 'Maya', status: 'Done', due: 'Mon' },
        { id: 't2', task: 'Ship CSV table import & sorting', owner: 'Alex', status: 'In Progress', due: 'Wed' },
        { id: 't3', task: 'Enable SAML SSO + TOTP audit policy', owner: 'Priya', status: 'Todo', due: 'Fri' },
      ],
    },
  });
}

export function cycleTrackerItemStatus(
  elements: ExcalidrawElement[],
  trackerId: string,
  itemId: string
): ExcalidrawElement[] {
  const nextOrder: Record<'Todo' | 'In Progress' | 'Done', 'Todo' | 'In Progress' | 'Done'> = {
    Todo: 'In Progress',
    'In Progress': 'Done',
    Done: 'Todo',
  };
  return elements.map((el) => {
    if (el.id !== trackerId || !el.trackerData) return el;
    return {
      ...el,
      trackerData: {
        ...el.trackerData,
        items: el.trackerData.items.map((item) =>
          item.id === itemId ? { ...item, status: nextOrder[item.status] } : item
        ),
      },
      version: el.version + 1,
    };
  });
}

export function createWashiTapeElement(
  center: Point,
  theme: 'light' | 'dark',
  pattern: 'diagonal' | 'dots' | 'grid' | 'stars' = 'diagonal'
): ExcalidrawElement {
  const colors: Record<typeof pattern, { stroke: string; fill: string }> = {
    diagonal: { stroke: '#F59E0B', fill: theme === 'dark' ? '#78350F' : '#FDE68A' },
    dots: { stroke: '#EC4899', fill: theme === 'dark' ? '#831843' : '#FBCFE8' },
    grid: { stroke: '#0EA5E9', fill: theme === 'dark' ? '#0C4A6E' : '#BAE6FD' },
    stars: { stroke: '#8B5CF6', fill: theme === 'dark' ? '#4C1D95' : '#DDD6FE' },
  };
  const pal = colors[pattern];
  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - 105),
    y: Math.round(center.y - 20),
    width: 210,
    height: 40,
    strokeColor: pal.stroke,
    backgroundColor: pal.fill,
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    opacity: 90,
    shapeVariant: 'washi-tape',
    washiPattern: pattern,
    text: '',
  });
}

export function createFaceStampElement(
  center: Point,
  authorName: string,
  color = '#4F46E5'
): ExcalidrawElement {
  const parts = authorName.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : (parts[0] || 'V').slice(0, 2).toUpperCase();
  return createExcalidrawElement({
    type: 'ellipse',
    x: Math.round(center.x - 28),
    y: Math.round(center.y - 28),
    width: 56,
    height: 56,
    strokeColor: '#FFFFFF',
    backgroundColor: color,
    fillStyle: 'solid',
    strokeWidth: 2,
    roughness: 0,
    shadow: 'lifted',
    shapeVariant: 'face-stamp',
    authorName,
    stampAvatarInitials: initials,
    stampAvatarColor: color,
    text: '',
  });
}

export function createMediaCardElement(
  center: Point,
  theme: 'light' | 'dark',
  title = 'User Interview Clip',
  mediaKind: 'audio' | 'video' | 'gif' | 'link' = 'audio',
  mediaUrl = 'https://velum.design/media/clip'
): ExcalidrawElement {
  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - 150),
    y: Math.round(center.y - 54),
    width: 300,
    height: 108,
    strokeColor: theme === 'dark' ? '#38BDF8' : '#0284C7',
    backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 14,
    shadow: 'subtle',
    shapeVariant: 'media-card',
    mediaKind,
    mediaUrl,
    text: title,
  });
}

// =============================================================================
// 6. WORKSHOP AI ASSIST (PREVIEWABLE PROPOSALS — ZERO UNEXPECTED MUTATIONS)
// =============================================================================

export type WorkshopAiAssistAction =
  | 'extract-actions'
  | 'expand-mindmap'
  | 'generate-table'
  | 'generate-timeline'
  | 'generate-stickies'
  | 'shorten-text'
  | 'executive-tone'
  | 'translate-text'
  | 'explain-selection';

export type WorkshopAiTargetLang = 'ES' | 'FR' | 'DE' | 'JA' | 'HI' | 'PT';

export interface WorkshopAiPreviewProposal {
  action: WorkshopAiAssistAction;
  title: string;
  summary: string;
  providerLabel?: string;
  aiPowered?: boolean;
  mode: 'append-elements' | 'patch-selected-text' | 'read-only-insight';
  proposedElements?: ExcalidrawElement[];
  patchedTexts?: Array<{ id: string; before: string; after: string }>;
  insightText?: string;
}

const TRANSLATE_DICT: Record<WorkshopAiTargetLang, Array<[RegExp, string]>> = {
  ES: [
    [/\bNext\b/gi, 'Siguiente'],
    [/\bSprint\b/gi, 'Sprint'],
    [/\bAction Items?\b/gi, 'Elementos de acción'],
    [/\bDone\b/gi, 'Completado'],
    [/\bGoal\b/gi, 'Objetivo'],
    [/\bUser\b/gi, 'Usuario'],
  ],
  FR: [
    [/\bNext\b/gi, 'Suivant'],
    [/\bAction Items?\b/gi, "Points d'action"],
    [/\bDone\b/gi, 'Terminé'],
    [/\bGoal\b/gi, 'Objectif'],
    [/\bUser\b/gi, 'Utilisateur'],
  ],
  DE: [
    [/\bNext\b/gi, 'Nächste'],
    [/\bAction Items?\b/gi, 'Aufgaben'],
    [/\bDone\b/gi, 'Erledigt'],
    [/\bGoal\b/gi, 'Ziel'],
    [/\bUser\b/gi, 'Benutzer'],
  ],
  JA: [
    [/\bNext\b/gi, '次'],
    [/\bAction Items?\b/gi, 'アクション項目'],
    [/\bDone\b/gi, '完了'],
    [/\bGoal\b/gi, '目標'],
    [/\bUser\b/gi, 'ユーザー'],
  ],
  HI: [
    [/\bNext\b/gi, 'अगला'],
    [/\bAction Items?\b/gi, 'कार्य बिंदु'],
    [/\bDone\b/gi, 'पूर्ण'],
    [/\bGoal\b/gi, 'लक्ष्य'],
    [/\bUser\b/gi, 'उपयोगकर्ता'],
  ],
  PT: [
    [/\bNext\b/gi, 'Próximo'],
    [/\bAction Items?\b/gi, 'Itens de ação'],
    [/\bDone\b/gi, 'Concluído'],
    [/\bGoal\b/gi, 'Objetivo'],
    [/\bUser\b/gi, 'Usuário'],
  ],
};

export function generateWorkshopAiAssistPreview(params: {
  action: WorkshopAiAssistAction;
  elements: ExcalidrawElement[];
  selectedIds: string[];
  viewportCenter: Point;
  theme: 'light' | 'dark';
  promptText?: string;
  targetLang?: WorkshopAiTargetLang;
}): WorkshopAiPreviewProposal {
  const { action, elements, selectedIds, viewportCenter, theme, promptText, targetLang = 'ES' } = params;
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const selected = selectedIds.length > 0 ? active.filter((e) => selectedIds.includes(e.id)) : active;

  if (action === 'generate-stickies') {
    const topic = promptText?.trim() || 'Workshop Brainstorm';
    const ideas = [
      `${topic}: High-impact quick win`,
      `${topic}: User friction to eliminate`,
      `${topic}: Experiment to validate this week`,
      `${topic}: Cross-team dependency to unblock`,
      `${topic}: Metric that proves success`,
      `${topic}: Bold bet for next quarter`,
    ];
    const fills = theme === 'dark'
      ? ['#423B1F', '#1D334A', '#1B3829', '#3D2337', '#2E2649', '#45281C']
      : ['#FEF3C7', '#DBEAFE', '#DCFCE7', '#FCE7F3', '#EDE9FE', '#FFEDD5'];
    const strokes = theme === 'dark'
      ? ['#CA8A04', '#38BDF8', '#4ADE80', '#F472B6', '#A78BFA', '#FB923C']
      : ['#D97706', '#2563EB', '#16A34A', '#DB2777', '#7C3AED', '#EA580C'];
    const stickies = ideas.map((idea, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      return createExcalidrawElement({
        type: 'sticky',
        x: Math.round(viewportCenter.x - 310 + col * 212),
        y: Math.round(viewportCenter.y - 160 + row * 172),
        width: 192,
        height: 148,
        backgroundColor: fills[idx % fills.length],
        strokeColor: strokes[idx % strokes.length],
        fillStyle: 'solid',
        strokeWidth: 1.5,
        roughness: 0,
        borderRadius: 12,
        shadow: 'lifted',
        fontSize: 14,
        text: idea,
        authorName: 'AI Assist',
      });
    });
    return {
      action,
      title: `Generate Stickies: ${topic.slice(0, 32)}`,
      summary: `Prepared ${stickies.length} color-coded brainstorming sticky notes for "${topic}".`,
      mode: 'append-elements',
      proposedElements: stickies,
    };
  }

  if (action === 'extract-actions') {
    const candidates = selected
      .filter((e) => e.text && e.text.trim().length > 2)
      .sort((a, b) => (b.votes || 0) - (a.votes || 0))
      .slice(0, 5);
    const items =
      candidates.length > 0
        ? candidates.map((c) => `[ ] ${c.text!.split('\n')[0].slice(0, 52)}`)
        : ['[ ] Assign owners to top-voted ideas', '[ ] Confirm Q3 delivery milestones', '[ ] Schedule follow-up architecture review'];
    const card = createExcalidrawElement({
      type: 'rectangle',
      x: Math.round(viewportCenter.x - 160),
      y: Math.round(viewportCenter.y - 95),
      width: 320,
      height: Math.max(170, 56 + items.length * 26),
      strokeColor: theme === 'dark' ? '#34D399' : '#059669',
      backgroundColor: theme === 'dark' ? '#0D261F' : '#ECFDF5',
      fillStyle: 'solid',
      borderRadius: 14,
      shadow: 'lifted',
      shapeVariant: 'checklist-card',
      fontSize: 13.5,
      text: `Action Plan\n${items.join('\n')}`,
    });
    return {
      action,
      title: 'Extract Action Items Card',
      summary: `Synthesized ${items.length} actionable checklist items from ${candidates.length || 'board'} notes.`,
      mode: 'append-elements',
      proposedElements: [card],
    };
  }

  if (action === 'expand-mindmap') {
    const anchor = selected.find((e) => e.type !== 'arrow' && e.type !== 'line' && e.type !== 'frame') || selected[0];
    const topic = (anchor?.text || promptText || 'Core Strategy').split('\n')[0];
    const branches = [
      `${topic}: Quick Wins`,
      `${topic}: Key Dependencies`,
      `${topic}: Success Metrics`,
    ];
    if (anchor) {
      const generated: ExcalidrawElement[] = [];
      const b = getNormalizedBounds(anchor);
      const pal = theme === 'dark' ? MINDMAP_BRANCH_PALETTES_DARK[1] : MINDMAP_BRANCH_PALETTES_LIGHT[1];
      branches.forEach((label, idx) => {
        const node = createExcalidrawElement({
          type: 'rectangle',
          x: Math.round(b.maxX + 96),
          y: Math.round(b.minY + (idx - 1) * 74),
          width: 210,
          height: 52,
          strokeColor: pal.stroke,
          backgroundColor: pal.fill,
          fillStyle: 'solid',
          strokeWidth: 2,
          roughness: 0,
          borderRadius: 12,
          fontSize: 13.5,
          text: label,
          mindmapParentId: anchor.id,
          mindmapColor: pal.stroke,
        });
        const arrow = createExcalidrawElement({
          type: 'arrow',
          x: b.maxX,
          y: b.centerY,
          width: 96,
          height: 0,
          points: [
            { x: 0, y: 0 },
            { x: 96, y: 0 },
          ],
          strokeColor: pal.stroke,
          strokeWidth: 2,
          roughness: 0,
          arrowRouting: 'curved',
          endArrowhead: 'arrow',
          startBinding: { elementId: anchor.id, focus: 0, gap: 6, port: 'right' },
          endBinding: { elementId: node.id, focus: 0, gap: 6, port: 'left' },
        });
        generated.push(node, arrow);
      });
      return {
        action,
        title: `Expand Mind Map from "${topic.slice(0, 24)}"`,
        summary: `Proposes 3 structured sub-branches linked to "${topic}".`,
        mode: 'append-elements',
        proposedElements: generated,
      };
    }
    const starter = createMindMapStarterTree(viewportCenter, theme, topic, branches);
    return {
      action,
      title: 'Generate Mind Map Tree',
      summary: `Creates a structured 4-node mind map around "${topic}".`,
      mode: 'append-elements',
      proposedElements: starter,
    };
  }

  if (action === 'generate-table') {
    const topic = promptText?.trim() || 'Sprint Delivery Matrix';
    const rows = [
      ['Workstream', 'Owner', 'Impact', 'Status'],
      [`${topic} Discovery`, 'Product', 'High', 'Done'],
      ['Canvas & Table Sync', 'Platform', 'High', 'In Progress'],
      ['Enterprise Governance', 'Security', 'Medium', 'Planned'],
    ];
    const tbl = createExcalidrawElement({
      type: 'table',
      x: Math.round(viewportCenter.x - 240),
      y: Math.round(viewportCenter.y - 95),
      width: 480,
      height: 190,
      strokeColor: theme === 'dark' ? '#94A3B8' : '#1E293B',
      backgroundColor: theme === 'dark' ? '#121620' : '#FFFFFF',
      fillStyle: 'solid',
      tableData: { rows, headerRow: true },
    });
    return {
      action,
      title: 'Generate Structured Table',
      summary: `Creates a 4×4 interactive table for "${topic}".`,
      mode: 'append-elements',
      proposedElements: [tbl],
    };
  }

  if (action === 'generate-timeline') {
    const topic = promptText?.trim() || 'Launch Roadmap';
    const phases = [
      { label: 'Phase 1 · Align', detail: 'Scope & stakeholder kickoff', color: '#4F46E5', fill: theme === 'dark' ? '#1E1B4B' : '#EEF2FF' },
      { label: 'Phase 2 · Build', detail: 'Core implementation & QA', color: '#059669', fill: theme === 'dark' ? '#063729' : '#D1FAE5' },
      { label: 'Phase 3 · Launch', detail: 'Rollout, telemetry & review', color: '#D97706', fill: theme === 'dark' ? '#3F2305' : '#FEF3C7' },
    ];
    const generated: ExcalidrawElement[] = [
      createExcalidrawElement({
        type: 'frame',
        x: Math.round(viewportCenter.x - 360),
        y: Math.round(viewportCenter.y - 120),
        width: 720,
        height: 240,
        frameName: `${topic} · Timeline`,
        strokeColor: theme === 'dark' ? '#475569' : '#CBD5E1',
        backgroundColor: theme === 'dark' ? '#0F172A' : '#F8FAFC',
        fillStyle: 'solid',
      }),
    ];
    phases.forEach((p, idx) => {
      generated.push(
        createExcalidrawElement({
          type: 'rectangle',
          x: Math.round(viewportCenter.x - 330 + idx * 230),
          y: Math.round(viewportCenter.y - 45),
          width: 205,
          height: 112,
          strokeColor: p.color,
          backgroundColor: p.fill,
          fillStyle: 'solid',
          borderRadius: 12,
          fontSize: 14,
          text: `${p.label}\n${p.detail}`,
        })
      );
    });
    return {
      action,
      title: `Generate Timeline: ${topic}`,
      summary: 'Creates a 3-phase roadmap section with milestone cards.',
      mode: 'append-elements',
      proposedElements: generated,
    };
  }

  if (action === 'shorten-text' || action === 'executive-tone' || action === 'translate-text') {
    const textTargets = selected.filter((e) => e.text && e.text.trim().length > 0).slice(0, 8);
    const patchedTexts = textTargets.map((el) => {
      const before = el.text || '';
      let after = before;
      if (action === 'shorten-text') {
        const words = before.replace(/\s+/g, ' ').trim().split(' ');
        after = words.length > 9 ? `${words.slice(0, 8).join(' ')}…` : before.trim();
      } else if (action === 'executive-tone') {
        after = before.trim().replace(/^([a-z])/, (m) => m.toUpperCase());
        if (!/^Decision:|^Outcome:|^Priority:/i.test(after)) {
          after = `Priority: ${after}`;
        }
      } else {
        after = before;
        for (const [rx, rep] of TRANSLATE_DICT[targetLang]) {
          after = after.replace(rx, rep);
        }
        after = `[${targetLang}] ${after}`;
      }
      return { id: el.id, before, after };
    });

    return {
      action,
      title:
        action === 'shorten-text'
          ? 'Shorten Selected Text'
          : action === 'executive-tone'
          ? 'Executive Tone Rewrite'
          : `Translate Selection → ${targetLang}`,
      summary:
        patchedTexts.length > 0
          ? `Ready to update ${patchedTexts.length} selected element${patchedTexts.length > 1 ? 's' : ''}.`
          : 'Select one or more shapes or stickies with text to preview edits.',
      mode: 'patch-selected-text',
      patchedTexts,
    };
  }

  // explain-selection
  const stickies = selected.filter((e) => e.type === 'sticky').length;
  const shapes = selected.filter((e) => e.type === 'rectangle' || e.type === 'ellipse' || e.type === 'diamond').length;
  const connectors = selected.filter((e) => e.type === 'arrow' || e.type === 'line').length;
  const labels = selected
    .map((e) => e.text || e.frameName)
    .filter((t): t is string => Boolean(t && t.trim()))
    .slice(0, 6)
    .map((t) => `• ${t.split('\n')[0].slice(0, 48)}`);

  return {
    action,
    title: 'Board & Selection Walkthrough',
    summary: `Analyzed ${selected.length} elements (${shapes} shapes, ${stickies} stickies, ${connectors} connectors).`,
    mode: 'read-only-insight',
    insightText:
      labels.length > 0
        ? `Key nodes on board:\n${labels.join('\n')}`
        : 'Add shapes, stickies, or connectors to inspect their structure.',
  };
}
