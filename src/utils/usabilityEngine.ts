import {
  ExcalidrawElement,
  ElementType,
  Point,
  SceneDocument,
} from '../types/excalidraw';
import {
  createExcalidrawElement,
  extractSceneFromCalqueSVG,
  getNormalizedBounds,
  parseExcalidrawJSON,
  parseMermaidToExcalidraw,
} from './excalidrawEngine';
import { recomputeBoundArrows } from './excalidrawGeometry';
import { parseDrawioXmlToElements, parseExcalidrawFileEnhanced } from './interoperabilityImporters';
import {
  looksLikePrismaSchema,
  looksLikeSQLDDL,
  parsePrismaSchemaToElements,
  parseSQLDDLToElements,
} from './structuredParsers';

// ============================================================================
// 1. TYPE-TO-FLOW SHORTHAND ("Auth -> API -> Redis")
// ============================================================================

export interface ParsedFlowSegment {
  label: string;
  edgeLabel?: string;
  isDecision?: boolean;
}

export function looksLikeFlowSyntax(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed || trimmed.includes('\n')) {
    // Allow single-line or first-line chain detection
    const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length !== 1) return false;
  }
  return /(?:-->|=>|->|→)/.test(trimmed) && parseFlowChainSegments(trimmed).length >= 2;
}

export function parseFlowChainSegments(input: string): ParsedFlowSegment[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  // Split by arrow operators while capturing optional -[label]-> syntax
  const normalized = trimmed.replace(/→/g, '->');
  const tokenRegex = /\s*(?:-\[([^\]]+)\]->|--+>|=>|->)\s*/g;
  const parts: string[] = [];
  const edgeLabels: (string | undefined)[] = [];

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(normalized)) !== null) {
    parts.push(normalized.slice(lastIdx, match.index).trim());
    edgeLabels.push(match[1]?.trim() || undefined);
    lastIdx = match.index + match[0].length;
  }
  parts.push(normalized.slice(lastIdx).trim());

  const cleaned = parts
    .map((raw, idx) => {
      const stripped = raw.replace(/^[\[(]|[\])]$/g, '').trim();
      const isDecision = /^\{.*\}$/.test(raw);
      const label = isDecision ? raw.slice(1, -1).trim() : stripped;
      return {
        label,
        edgeLabel: idx > 0 ? edgeLabels[idx - 1] : undefined,
        isDecision,
      };
    })
    .filter((seg) => seg.label.length > 0);

  return cleaned;
}

export function parseTypeToFlowSyntax(
  input: string,
  origin: Point = { x: 160, y: 180 },
  theme: 'light' | 'dark' = 'light'
): ExcalidrawElement[] {
  const segments = parseFlowChainSegments(input);
  if (segments.length < 2) return [];

  const strokeColor = theme === 'dark' ? '#e5e7eb' : '#1e1e1e';
  const nodeFill = theme === 'dark' ? '#25263b' : '#f1f3f9';
  const decisionFill = theme === 'dark' ? '#2c223f' : '#ede9fe';
  const gapX = 76;
  const nodeHeight = 72;

  const widths = segments.map((s) => Math.max(138, Math.min(240, 44 + s.label.length * 8.5)));
  const totalWidth = widths.reduce((acc, w) => acc + w, 0) + gapX * (segments.length - 1);
  let cursorX = Math.round(origin.x - totalWidth / 2);
  const topY = Math.round(origin.y - nodeHeight / 2);

  const nodes: ExcalidrawElement[] = [];
  const arrows: ExcalidrawElement[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const w = widths[i];
    const node = createExcalidrawElement({
      type: seg.isDecision ? 'diamond' : 'rectangle',
      x: cursorX,
      y: topY,
      width: w,
      height: seg.isDecision ? 88 : nodeHeight,
      text: seg.label,
      strokeColor,
      backgroundColor: seg.isDecision ? decisionFill : nodeFill,
      fillStyle: 'solid',
      fontFamily: 2,
      fontSize: 15,
      roughness: 1,
      borderRadius: 10,
    });
    nodes.push(node);

    if (i > 0) {
      const prev = nodes[i - 1];
      const sx = prev.x + prev.width + 4;
      const sy = prev.y + prev.height / 2;
      const ex = node.x - 4;
      const ey = node.y + node.height / 2;
      arrows.push(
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
          text: seg.edgeLabel || '',
          strokeColor,
          backgroundColor: 'transparent',
          fontFamily: 2,
          fontSize: 13,
          startBinding: { elementId: prev.id, focus: 0, gap: 4, port: 'right' },
          endBinding: { elementId: node.id, focus: 0, gap: 4, port: 'left' },
          endArrowhead: 'arrow',
          arrowRouting: 'straight',
        })
      );
    }

    cursorX += w + gapX;
  }

  return [...nodes, ...arrows];
}

// ============================================================================
// 2. INLINE CANVAS "/" COMMAND PALETTE
// ============================================================================

export type SlashCommandId =
  | 'template'
  | 'table'
  | 'sticky'
  | 'frame'
  | 'checklist'
  | 'flow'
  | 'cards'
  | 'decision'
  | 'rect'
  | 'card'
  | 'callout'
  | 'wireframe'
  | 'browser'
  | 'phone';

export interface SlashCommandDef {
  id: SlashCommandId;
  trigger: string;
  label: string;
  hint: string;
  keywords: string;
}

export const SLASH_COMMANDS: SlashCommandDef[] = [
  {
    id: 'template',
    trigger: '/template',
    label: 'Open Template Studio',
    hint: 'Insert pre-built architecture, flowchart, ERD, or UML diagrams',
    keywords: 'template studio architecture flowchart erd uml c4 insert blueprint',
  },
  {
    id: 'flow',
    trigger: '/flow',
    label: '3-Step Process Flow',
    hint: 'Connected Input -> Process -> Output cards',
    keywords: 'flow process arrow diagram chain',
  },
  {
    id: 'rect',
    trigger: '/rect',
    label: 'Quick Rectangle Block',
    hint: 'Clean labeled rectangle node ready to edit or connect',
    keywords: 'rect rectangle box node shape block',
  },
  {
    id: 'card',
    trigger: '/card',
    label: 'Structured Feature Card',
    hint: 'Card block with title & body text',
    keywords: 'card panel block container summary',
  },
  {
    id: 'callout',
    trigger: '/callout',
    label: 'Annotation Callout',
    hint: 'Speech/callout annotation for design reviews',
    keywords: 'callout annotation speech note comment bubble',
  },
  {
    id: 'wireframe',
    trigger: '/wireframe',
    label: 'Login Wireframe Stack',
    hint: 'Navbar + Card + Email Input + CTA Button wireframe',
    keywords: 'wireframe ui screen form login button input',
  },
  {
    id: 'browser',
    trigger: '/browser',
    label: 'Browser Frame',
    hint: 'Desktop browser viewport stencil for UI mockups',
    keywords: 'browser window web viewport desktop ui',
  },
  {
    id: 'phone',
    trigger: '/phone',
    label: 'Mobile Phone Frame',
    hint: '390px mobile screen stencil for app wireframes',
    keywords: 'phone mobile ios android viewport app ui',
  },
  {
    id: 'table',
    trigger: '/table',
    label: 'Editable Data Table',
    hint: 'Use /table 3x4 for custom rows & columns',
    keywords: 'table grid spreadsheet matrix rows cols',
  },
  {
    id: 'sticky',
    trigger: '/sticky',
    label: 'Warm Sticky Note',
    hint: 'Quick idea post-it ready to type & vote',
    keywords: 'sticky note postit brainstorm idea',
  },
  {
    id: 'checklist',
    trigger: '/checklist',
    label: 'Checklist Card',
    hint: 'Structured action card with check items',
    keywords: 'checklist todo task list action',
  },
  {
    id: 'frame',
    trigger: '/frame',
    label: 'Presentation Frame',
    hint: 'Slide container for sections or decks',
    keywords: 'frame slide container artboard section',
  },
  {
    id: 'cards',
    trigger: '/cards',
    label: '3 Feature Cards',
    hint: 'Evenly aligned comparison columns',
    keywords: 'cards columns row grid comparison',
  },
  {
    id: 'decision',
    trigger: '/decision',
    label: 'Decision Fork',
    hint: 'Diamond router connected to Yes / No paths',
    keywords: 'decision diamond branch fork yes no',
  },
];

export function filterSlashCommands(rawInput: string): SlashCommandDef[] {
  const trimmed = rawInput.trim().toLowerCase();
  if (!trimmed.startsWith('/')) return [];
  const token = trimmed.slice(1).split(/\s+/)[0] || '';
  if (!token) return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter(
    (cmd) =>
      cmd.trigger.slice(1).startsWith(token) ||
      cmd.label.toLowerCase().includes(token) ||
      cmd.keywords.includes(token)
  );
}

export function buildSlashCommandElements(
  commandId: SlashCommandId,
  origin: Point,
  rawArgs = '',
  theme: 'light' | 'dark' = 'light'
): ExcalidrawElement[] {
  const strokeColor = theme === 'dark' ? '#e5e7eb' : '#1e1e1e';
  const cardFill = theme === 'dark' ? '#25263b' : '#f4f6fb';
  const ox = Math.round(origin.x);
  const oy = Math.round(origin.y);

  switch (commandId) {
    case 'template':
      return [];

    case 'flow':
      return parseTypeToFlowSyntax('Input -> Process -> Output', origin, theme);

    case 'table': {
      const dimMatch = rawArgs.match(/(\d+)\s*[x×]\s*(\d+)/i);
      const rowsCount = Math.max(2, Math.min(8, Number(dimMatch?.[1] || 3)));
      const colsCount = Math.max(2, Math.min(6, Number(dimMatch?.[2] || 3)));
      const rows = Array.from({ length: rowsCount }, (_, r) =>
        Array.from({ length: colsCount }, (_, c) =>
          r === 0 ? `Column ${c + 1}` : `Item ${r}.${c + 1}`
        )
      );
      const width = colsCount * 116;
      const height = rowsCount * 42;
      return [
        createExcalidrawElement({
          type: 'table',
          x: Math.round(ox - width / 2),
          y: Math.round(oy - height / 2),
          width,
          height,
          strokeColor,
          backgroundColor: theme === 'dark' ? '#1c1d2b' : '#ffffff',
          fillStyle: 'solid',
          fontFamily: 2,
          fontSize: 13,
          tableData: { rows, headerRow: true },
        }),
      ];
    }

    case 'sticky':
      return [
        createExcalidrawElement({
          type: 'sticky',
          x: ox - 95,
          y: oy - 85,
          width: 190,
          height: 170,
          text: 'Key idea…',
          strokeColor: '#9c7813',
          backgroundColor: '#fff3bf',
          fillStyle: 'solid',
          fontFamily: 1,
          fontSize: 16,
          shadow: 'subtle',
        }),
      ];

    case 'checklist':
      return [
        createExcalidrawElement({
          type: 'rectangle',
          x: ox - 120,
          y: oy - 75,
          width: 240,
          height: 150,
          text: '[ ] Define scope\n[ ] Review dependencies\n[ ] Ship milestone',
          strokeColor,
          backgroundColor: theme === 'dark' ? '#1e293b' : '#ecfdf5',
          fillStyle: 'solid',
          fontFamily: 2,
          fontSize: 14,
          textAlign: 'left',
          borderRadius: 12,
        }),
      ];

    case 'frame':
      return [
        createExcalidrawElement({
          type: 'frame',
          x: ox - 260,
          y: oy - 170,
          width: 520,
          height: 340,
          frameName: 'Section Frame',
          name: 'Section Frame',
          strokeColor: theme === 'dark' ? '#818cf8' : '#6965db',
          backgroundColor: 'transparent',
          fillStyle: 'solid',
          strokeStyle: 'dashed',
        }),
      ];

    case 'cards': {
      const titles = ['Option A', 'Option B', 'Option C'];
      const fills =
        theme === 'dark'
          ? ['#232742', '#26342e', '#332820']
          : ['#eef2ff', '#ecfdf5', '#fff7ed'];
      return titles.map((t, i) =>
        createExcalidrawElement({
          type: 'rectangle',
          x: ox - 270 + i * 190,
          y: oy - 65,
          width: 168,
          height: 130,
          text: `${t}\nNotes…`,
          strokeColor,
          backgroundColor: fills[i],
          fillStyle: 'solid',
          fontFamily: 2,
          fontSize: 15,
          borderRadius: 12,
        })
      );
    }

    case 'decision': {
      const diamond = createExcalidrawElement({
        type: 'diamond',
        x: ox - 76,
        y: oy - 48,
        width: 152,
        height: 96,
        text: 'Valid?',
        strokeColor,
        backgroundColor: theme === 'dark' ? '#2c223f' : '#ede9fe',
        fillStyle: 'solid',
        fontFamily: 2,
        fontSize: 15,
      });
      const yesNode = createExcalidrawElement({
        type: 'rectangle',
        x: ox + 150,
        y: oy - 92,
        width: 150,
        height: 68,
        text: 'Continue',
        strokeColor,
        backgroundColor: cardFill,
        fillStyle: 'solid',
        fontFamily: 2,
        fontSize: 14,
        borderRadius: 10,
      });
      const noNode = createExcalidrawElement({
        type: 'rectangle',
        x: ox + 150,
        y: oy + 24,
        width: 150,
        height: 68,
        text: 'Handle Error',
        strokeColor,
        backgroundColor: cardFill,
        fillStyle: 'solid',
        fontFamily: 2,
        fontSize: 14,
        borderRadius: 10,
      });
      const a1 = createExcalidrawElement({
        type: 'arrow',
        x: diamond.x + diamond.width,
        y: diamond.y + diamond.height / 2,
        width: 74,
        height: -58,
        points: [
          { x: 0, y: 0 },
          { x: 74, y: -58 },
        ],
        text: 'Yes',
        strokeColor,
        backgroundColor: 'transparent',
        fontFamily: 2,
        fontSize: 12,
        startBinding: { elementId: diamond.id, focus: 0, gap: 4, port: 'right' },
        endBinding: { elementId: yesNode.id, focus: 0, gap: 4, port: 'left' },
        endArrowhead: 'arrow',
      });
      const a2 = createExcalidrawElement({
        type: 'arrow',
        x: diamond.x + diamond.width,
        y: diamond.y + diamond.height / 2,
        width: 74,
        height: 58,
        points: [
          { x: 0, y: 0 },
          { x: 74, y: 58 },
        ],
        text: 'No',
        strokeColor,
        backgroundColor: 'transparent',
        fontFamily: 2,
        fontSize: 12,
        startBinding: { elementId: diamond.id, focus: 0, gap: 4, port: 'right' },
        endBinding: { elementId: noNode.id, focus: 0, gap: 4, port: 'left' },
        endArrowhead: 'arrow',
      });
      return recomputeBoundArrows([diamond, yesNode, noNode, a1, a2], new Set([diamond.id, yesNode.id, noNode.id]));
    }

    case 'rect':
      return [
        createExcalidrawElement({
          type: 'rectangle',
          x: ox - 95,
          y: oy - 44,
          width: 190,
          height: 88,
          text: rawArgs || 'New Block',
          strokeColor,
          backgroundColor: cardFill,
          fillStyle: 'solid',
          fontFamily: 2,
          fontSize: 15,
          borderRadius: 10,
        }),
      ];

    case 'card':
      return [
        createExcalidrawElement({
          type: 'rectangle',
          shapeVariant: 'wire-card',
          x: ox - 130,
          y: oy - 75,
          width: 260,
          height: 150,
          text: rawArgs || 'Feature Card\nDescribe key workflow details here.',
          strokeColor,
          backgroundColor: theme === 'dark' ? '#171c28' : '#ffffff',
          fillStyle: 'solid',
          fontFamily: 2,
          fontSize: 14,
          textAlign: 'left',
          borderRadius: 12,
        }),
      ];

    case 'callout':
      return [
        createExcalidrawElement({
          type: 'rectangle',
          shapeVariant: 'speech-bubble',
          x: ox - 110,
          y: oy - 56,
          width: 220,
          height: 112,
          text: rawArgs || 'Design review note…',
          strokeColor: '#4f46e5',
          backgroundColor: theme === 'dark' ? '#1e1b4b' : '#eef2ff',
          fillStyle: 'solid',
          fontFamily: 1,
          fontSize: 14,
        }),
      ];

    case 'browser':
      return [
        createExcalidrawElement({
          type: 'rectangle',
          shapeVariant: 'browser',
          x: ox - 190,
          y: oy - 130,
          width: 380,
          height: 260,
          text: rawArgs || 'app.calque.dev/dashboard',
          strokeColor,
          backgroundColor: theme === 'dark' ? '#111827' : '#ffffff',
          fillStyle: 'solid',
          fontFamily: 2,
          fontSize: 13,
          textAlign: 'left',
        }),
      ];

    case 'phone':
      return [
        createExcalidrawElement({
          type: 'rectangle',
          shapeVariant: 'phone',
          x: ox - 110,
          y: oy - 190,
          width: 220,
          height: 380,
          text: rawArgs || 'Mobile Screen',
          strokeColor,
          backgroundColor: theme === 'dark' ? '#111827' : '#ffffff',
          fillStyle: 'solid',
          fontFamily: 2,
          fontSize: 14,
          textAlign: 'left',
        }),
      ];

    case 'wireframe': {
      const card = createExcalidrawElement({
        type: 'rectangle',
        shapeVariant: 'wire-card',
        x: ox - 150,
        y: oy - 135,
        width: 300,
        height: 270,
        text: rawArgs || 'Workspace Sign In',
        strokeColor,
        backgroundColor: theme === 'dark' ? '#171c28' : '#ffffff',
        fillStyle: 'solid',
        fontFamily: 2,
        fontSize: 15,
        textAlign: 'left',
        borderRadius: 12,
      });
      const input = createExcalidrawElement({
        type: 'rectangle',
        shapeVariant: 'wire-input',
        x: ox - 122,
        y: oy - 48,
        width: 244,
        height: 44,
        text: 'Work Email',
        strokeColor: theme === 'dark' ? '#64748b' : '#475569',
        backgroundColor: theme === 'dark' ? '#0f172a' : '#f8fafc',
        fillStyle: 'solid',
        fontFamily: 2,
        fontSize: 13,
        textAlign: 'left',
      });
      const cta = createExcalidrawElement({
        type: 'rectangle',
        shapeVariant: 'wire-button',
        x: ox - 122,
        y: oy + 20,
        width: 244,
        height: 44,
        text: 'Continue',
        strokeColor: '#4f46e5',
        backgroundColor: '#4f46e5',
        textColor: '#ffffff',
        fillStyle: 'solid',
        fontFamily: 2,
        fontSize: 14,
        textAlign: 'center',
      });
      return [card, input, cta];
    }
  }
}

export function parseSlashCommand(
  rawText: string,
  origin: Point,
  theme: 'light' | 'dark' = 'light'
): { command: SlashCommandDef; elements: ExcalidrawElement[] } | null {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith('/')) return null;
  const spaceIdx = trimmed.indexOf(' ');
  const trigger = (spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx)).toLowerCase();
  const args = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();
  const cmd = SLASH_COMMANDS.find((c) => c.trigger === trigger);
  if (!cmd) return null;
  const elements = buildSlashCommandElements(cmd.id, origin, args, theme);
  return { command: cmd, elements };
}

// ============================================================================
// 3. DROP-TO-SPLIT CONNECTORS (Drag shape onto an arrow -> A -> Card -> B)
// ============================================================================

function pointToSegmentDist(p: Point, a: Point, b: Point): number {
  const l2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  if (l2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
  t = Math.max(0.05, Math.min(0.95, t));
  return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
}

const SPLITABLE_SHAPES = new Set([
  'rectangle',
  'diamond',
  'ellipse',
  'sticky',
  'table',
]);

export function findArrowSplitCandidate(
  draggedElement: ExcalidrawElement,
  allElements: ExcalidrawElement[]
): { arrowId: string; distance: number } | null {
  if (!draggedElement || draggedElement.isDeleted || draggedElement.locked) return null;
  if (!SPLITABLE_SHAPES.has(draggedElement.type)) return null;

  const bounds = getNormalizedBounds(draggedElement);
  const center: Point = { x: bounds.centerX, y: bounds.centerY };
  const threshold = Math.min(72, Math.max(24, Math.min(bounds.width, bounds.height) * 0.48));

  let best: { arrowId: string; distance: number } | null = null;
  for (const el of allElements) {
    if (el.isDeleted || (el.type !== 'arrow' && el.type !== 'line')) continue;
    if (!el.points || el.points.length < 2) continue;
    if (
      el.startBinding?.elementId === draggedElement.id ||
      el.endBinding?.elementId === draggedElement.id
    ) {
      continue;
    }

    // Ignore tiny arrows shorter than the shape itself
    const first = { x: el.x + el.points[0].x, y: el.y + el.points[0].y };
    const lastPt = el.points[el.points.length - 1];
    const last = { x: el.x + lastPt.x, y: el.y + lastPt.y };
    const span = Math.hypot(last.x - first.x, last.y - first.y);
    if (span < 48) continue;

    let minDist = Infinity;
    for (let i = 0; i < el.points.length - 1; i++) {
      const p1 = { x: el.x + el.points[i].x, y: el.y + el.points[i].y };
      const p2 = { x: el.x + el.points[i + 1].x, y: el.y + el.points[i + 1].y };
      minDist = Math.min(minDist, pointToSegmentDist(center, p1, p2));
    }

    if (minDist <= threshold && (!best || minDist < best.distance)) {
      best = { arrowId: el.id, distance: minDist };
    }
  }

  return best;
}

export function spliceElementIntoArrow(
  allElements: ExcalidrawElement[],
  draggedId: string,
  arrowId: string
): ExcalidrawElement[] {
  const dragged = allElements.find((el) => el.id === draggedId && !el.isDeleted);
  const arrow = allElements.find((el) => el.id === arrowId && !el.isDeleted);
  if (!dragged || !arrow || !arrow.points || arrow.points.length < 2) return allElements;

  const originalEndBinding = arrow.endBinding ? { ...arrow.endBinding } : null;
  const origEndWorld: Point = {
    x: arrow.x + arrow.points[arrow.points.length - 1].x,
    y: arrow.y + arrow.points[arrow.points.length - 1].y,
  };
  const draggedBounds = getNormalizedBounds(dragged);

  // Determine outgoing start point
  const outStart: Point = {
    x: draggedBounds.maxX + 4,
    y: draggedBounds.centerY,
  };

  const incomingArrow: ExcalidrawElement = {
    ...arrow,
    endBinding: { elementId: dragged.id, focus: 0, gap: 4 },
    version: arrow.version + 1,
  };

  const outgoingArrow = createExcalidrawElement({
    type: arrow.type,
    x: outStart.x,
    y: outStart.y,
    width: origEndWorld.x - outStart.x,
    height: origEndWorld.y - outStart.y,
    points: [
      { x: 0, y: 0 },
      { x: origEndWorld.x - outStart.x, y: origEndWorld.y - outStart.y },
    ],
    strokeColor: arrow.strokeColor,
    strokeWidth: arrow.strokeWidth,
    strokeStyle: arrow.strokeStyle,
    roughness: arrow.roughness,
    backgroundColor: 'transparent',
    arrowRouting: arrow.arrowRouting || 'straight',
    startArrowhead: null,
    endArrowhead: arrow.endArrowhead ?? (arrow.type === 'arrow' ? 'arrow' : null),
    animatedFlow: arrow.animatedFlow,
    startBinding: { elementId: dragged.id, focus: 0, gap: 4 },
    endBinding: originalEndBinding,
  });

  const updated = allElements.map((el) => (el.id === arrow.id ? incomingArrow : el));
  const withNew = [...updated, outgoingArrow];
  const recomputeIds = new Set<string>([dragged.id]);
  if (arrow.startBinding?.elementId) recomputeIds.add(arrow.startBinding.elementId);
  if (originalEndBinding?.elementId) recomputeIds.add(originalEndBinding.elementId);

  return recomputeBoundArrows(withNew, recomputeIds);
}

// ============================================================================
// 4. MIXED-MARQUEE SELECTION FILTER
// ============================================================================

export type SelectionFilterKind = 'all' | 'shapes' | 'arrows' | 'text' | 'same-stroke';

export interface SelectionCategorySummary {
  total: number;
  shapesCount: number;
  arrowsCount: number;
  textCount: number;
  sameStrokeCount: number;
  hasMixedTypes: boolean;
}

const SHAPE_TYPES = new Set(['rectangle', 'diamond', 'ellipse', 'sticky', 'table', 'image', 'frame']);

export function computeSelectionCategories(
  selectedElements: ExcalidrawElement[]
): SelectionCategorySummary {
  const total = selectedElements.length;
  if (total === 0) {
    return {
      total: 0,
      shapesCount: 0,
      arrowsCount: 0,
      textCount: 0,
      sameStrokeCount: 0,
      hasMixedTypes: false,
    };
  }
  const primaryStroke = selectedElements[0].strokeColor.toLowerCase();
  let shapesCount = 0;
  let arrowsCount = 0;
  let textCount = 0;
  let sameStrokeCount = 0;

  for (const el of selectedElements) {
    if (SHAPE_TYPES.has(el.type)) shapesCount++;
    else if (el.type === 'arrow' || el.type === 'line') arrowsCount++;
    else if (el.type === 'text') textCount++;

    if (el.strokeColor.toLowerCase() === primaryStroke) sameStrokeCount++;
  }

  const distinctBuckets = [shapesCount > 0, arrowsCount > 0, textCount > 0].filter(Boolean).length;
  const hasMixedTypes = distinctBuckets >= 2 || (sameStrokeCount > 0 && sameStrokeCount < total);

  return {
    total,
    shapesCount,
    arrowsCount,
    textCount,
    sameStrokeCount,
    hasMixedTypes,
  };
}

export function filterSelectionByCategory(
  selectedElements: ExcalidrawElement[],
  kind: SelectionFilterKind
): string[] {
  if (kind === 'all') return selectedElements.map((e) => e.id);
  if (kind === 'shapes') return selectedElements.filter((e) => SHAPE_TYPES.has(e.type)).map((e) => e.id);
  if (kind === 'arrows') {
    return selectedElements.filter((e) => e.type === 'arrow' || e.type === 'line').map((e) => e.id);
  }
  if (kind === 'text') return selectedElements.filter((e) => e.type === 'text').map((e) => e.id);
  const primaryStroke = selectedElements[0]?.strokeColor.toLowerCase();
  if (!primaryStroke) return [];
  return selectedElements
    .filter((e) => e.strokeColor.toLowerCase() === primaryStroke)
    .map((e) => e.id);
}

// ============================================================================
// 5. SPRING-LOADED HOLD-KEY TIMING
// ============================================================================

export const SPRING_LOAD_TOOL_KEYS: Record<string, ElementType> = {
  e: 'eraser',
  h: 'hand',
  a: 'arrow',
  l: 'line',
  k: 'laser',
  m: 'highlighter',
};

export function evaluateHoldKeyRelease(params: {
  toolBeforeKey: ElementType;
  heldTool: ElementType;
  currentActiveTool: ElementType;
  pressedAtMs: number;
  releasedAtMs: number;
  usedPointerDuringHold: boolean;
  holdThresholdMs?: number;
}): { shouldRevert: boolean; nextTool: ElementType } {
  const threshold = params.holdThresholdMs ?? 220;
  const elapsed = params.releasedAtMs - params.pressedAtMs;
  if (
    params.currentActiveTool === params.heldTool &&
    params.toolBeforeKey !== params.heldTool &&
    (elapsed >= threshold || params.usedPointerDuringHold)
  ) {
    return { shouldRevert: true, nextTool: params.toolBeforeKey };
  }
  return { shouldRevert: false, nextTool: params.currentActiveTool };
}

// ============================================================================
// 6. DEEP IN-BOARD SEARCH JUMPS & WORKSPACE SORT
// ============================================================================

export interface DeepSceneSearchHit {
  scene: SceneDocument;
  matchSource: 'title' | 'tag' | 'element' | 'studio';
  matchedElementId?: string;
  matchSnippet?: string;
}

function collectElementTexts(el: ExcalidrawElement): string[] {
  return [
    el.text,
    el.frameName,
    el.name,
    el.c4Title,
    el.c4Technology,
    el.c4Description,
    el.tableData ? el.tableData.rows.flat().join(' ') : undefined,
  ].filter((s): s is string => Boolean(s && s.trim()));
}

function searchStudioDataStrings(value: unknown, normalized: string, depth = 0): string | null {
  if (depth > 6 || value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const clean = value.trim();
    if (clean && clean.toLowerCase().includes(normalized)) {
      return clean.replace(/\s+/g, ' ').slice(0, 64);
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = searchStudioDataStrings(item, normalized, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === 'id' || k === 'imageDataUrl' || k === 'color' || k === 'icon') continue;
      const hit = searchStudioDataStrings(v, normalized, depth + 1);
      if (hit) return hit;
    }
  }
  return null;
}

export function searchScenesDeep(
  scenes: SceneDocument[],
  query: string
): DeepSceneSearchHit[] {
  const nonTrashed = scenes.filter((s) => !s.isTrashed);
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return nonTrashed.map((scene) => ({ scene, matchSource: 'title' }));
  }

  const hits: DeepSceneSearchHit[] = [];
  for (const scene of nonTrashed) {
    if (scene.title.toLowerCase().includes(normalized)) {
      hits.push({ scene, matchSource: 'title' });
      continue;
    }

    const matchedTag = (scene.tags || []).find((t) => t.toLowerCase().includes(normalized));
    if (matchedTag) {
      hits.push({ scene, matchSource: 'tag', matchSnippet: matchedTag });
      continue;
    }

    let matchedEl: ExcalidrawElement | undefined;
    let snippet = '';

    const allElements: ExcalidrawElement[] = [
      ...(scene.elements || []),
      ...((scene.pages || []).flatMap((p) => p.elements || [])),
    ];

    for (const el of allElements) {
      if (el.isDeleted) continue;
      for (const text of collectElementTexts(el)) {
        if (text.toLowerCase().includes(normalized)) {
          matchedEl = el;
          snippet = text.replace(/\s+/g, ' ').trim().slice(0, 64);
          break;
        }
      }
      if (matchedEl) break;
    }

    if (matchedEl) {
      hits.push({
        scene,
        matchSource: 'element',
        matchedElementId: matchedEl.id,
        matchSnippet: snippet,
      });
      continue;
    }

    if (scene.studioData) {
      const studioSnippet = searchStudioDataStrings(scene.studioData, normalized);
      if (studioSnippet) {
        hits.push({
          scene,
          matchSource: 'studio',
          matchSnippet: studioSnippet,
        });
      }
    }
  }

  return hits;
}

export type WorkspaceSortMode = 'recent' | 'title' | 'objects';

export function sortWorkspaceScenes(
  scenes: SceneDocument[],
  sortBy: WorkspaceSortMode
): SceneDocument[] {
  const copy = [...scenes];
  if (sortBy === 'title') {
    return copy.sort((a, b) => a.title.localeCompare(b.title));
  }
  if (sortBy === 'objects') {
    return copy.sort((a, b) => (b.elements?.length || 0) - (a.elements?.length || 0));
  }
  return copy;
}

// ============================================================================
// 7. UNIVERSAL FILE DROP PARSER (.excalidraw, .mmd, .csv, .md, .svg)
// ============================================================================

function parseDelimitedToTable(
  rawText: string,
  origin: Point,
  theme: 'light' | 'dark',
  delimiter: ',' | '\t' | '|'
): ExcalidrawElement[] {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const parsedRows = lines
    .filter((line) => !(delimiter === '|' && /^\|?[\s:-]+\|/.test(line)))
    .slice(0, 14)
    .map((line) => {
      if (delimiter === '|') {
        return line
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      }
      return line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
    })
    .filter((r) => r.some((cell) => cell.length > 0));

  if (parsedRows.length === 0) return [];
  const colCount = Math.max(1, Math.min(8, Math.max(...parsedRows.map((r) => r.length))));
  const normalizedRows = parsedRows.map((row) =>
    Array.from({ length: colCount }, (_, idx) => row[idx] || '')
  );

  const width = Math.max(240, colCount * 124);
  const height = Math.max(96, normalizedRows.length * 40);
  return [
    createExcalidrawElement({
      type: 'table',
      x: Math.round(origin.x - width / 2),
      y: Math.round(origin.y - height / 2),
      width,
      height,
      strokeColor: theme === 'dark' ? '#e5e7eb' : '#1e1e1e',
      backgroundColor: theme === 'dark' ? '#1c1d2b' : '#ffffff',
      fillStyle: 'solid',
      fontFamily: 2,
      fontSize: 13,
      tableData: { rows: normalizedRows, headerRow: true },
    }),
  ];
}

export function parseImportedFileToElements(
  filename: string,
  content: string,
  origin: Point = { x: 240, y: 200 },
  theme: 'light' | 'dark' = 'light'
): { title: string; elements: ExcalidrawElement[] } {
  const cleanTitle = filename.replace(/\.[^/.]+$/, '').trim() || 'Imported Board';
  const lower = filename.toLowerCase();

  // 0. .drawio / .xml
  if (lower.endsWith('.drawio') || lower.endsWith('.xml') || content.includes('<mxGraphModel') || content.includes('<mxfile')) {
    const res = parseDrawioXmlToElements(content, origin, theme, cleanTitle);
    return { title: res.title, elements: res.elements };
  }

  // 1. .excalidraw / .json
  if (lower.endsWith('.excalidraw') || lower.endsWith('.json')) {
    try {
      const enhanced = parseExcalidrawFileEnhanced(content, cleanTitle);
      return { title: enhanced.title, elements: enhanced.elements };
    } catch {
      try {
        const parsed = parseExcalidrawJSON(content);
        return { title: cleanTitle, elements: parsed.elements };
      } catch {
        const rawJson = JSON.parse(content);
        if (Array.isArray(rawJson)) {
          const cards = rawJson.slice(0, 18).map((item, idx) =>
            createExcalidrawElement({
              type: 'rectangle',
              x: origin.x - 180 + (idx % 3) * 190,
              y: origin.y - 120 + Math.floor(idx / 3) * 100,
              width: 170,
              height: 80,
              text: typeof item === 'string' ? item : JSON.stringify(item).slice(0, 70),
              strokeColor: theme === 'dark' ? '#e5e7eb' : '#1e1e1e',
              backgroundColor: theme === 'dark' ? '#25263b' : '#eef2ff',
              fillStyle: 'solid',
              fontFamily: 2,
              fontSize: 13,
            })
          );
          return { title: cleanTitle, elements: cards };
        }
        throw new Error('Unsupported JSON structure');
      }
    }
  }

  // 1b. .prisma / .sql
  if (lower.endsWith('.prisma') || looksLikePrismaSchema(content)) {
    const prismaEls = parsePrismaSchemaToElements(content, origin, theme);
    if (prismaEls.length > 0) return { title: cleanTitle, elements: prismaEls };
  }

  if (lower.endsWith('.sql') || looksLikeSQLDDL(content)) {
    const sqlEls = parseSQLDDLToElements(content, origin, theme);
    if (sqlEls.length > 0) return { title: cleanTitle, elements: sqlEls };
  }

  // 2. .mmd / Mermaid
  if (lower.endsWith('.mmd') || lower.endsWith('.mermaid') || /^\s*(flowchart|graph)\s+/i.test(content)) {
    const compiled = parseMermaidToExcalidraw(content, { roughness: 1, fillStyle: 'solid' });
    if (compiled.length > 0) {
      return { title: cleanTitle, elements: compiled };
    }
  }

  // 3. .csv / .tsv
  if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
    const delimiter = lower.endsWith('.tsv') ? '\t' : ',';
    const tableEls = parseDelimitedToTable(content, origin, theme, delimiter);
    if (tableEls.length > 0) {
      return { title: cleanTitle, elements: tableEls };
    }
  }

  // 4. .svg (restore lossless Calque embedded scene metadata if present, else place vector image)
  if (lower.endsWith('.svg') || content.trim().startsWith('<svg')) {
    const recovered = extractSceneFromCalqueSVG(content);
    if (recovered && recovered.elements.length > 0) {
      return {
        title: recovered.title || cleanTitle,
        elements: recovered.elements,
      };
    }
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(content)}`;
    return {
      title: cleanTitle,
      elements: [
        createExcalidrawElement({
          type: 'image',
          x: Math.round(origin.x - 160),
          y: Math.round(origin.y - 120),
          width: 320,
          height: 240,
          imageDataUrl: encoded,
          strokeColor: 'transparent',
          backgroundColor: 'transparent',
          name: cleanTitle,
        }),
      ],
    };
  }

  // 5. .md / .txt -> markdown pipe table, flow chain, or structured cards
  const lines = content
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length >= 2 && lines[0].includes('|') && lines[1].includes('|')) {
    const mdTable = parseDelimitedToTable(content, origin, theme, '|');
    if (mdTable.length > 0) return { title: cleanTitle, elements: mdTable };
  }

  if (lines.length === 1 && looksLikeFlowSyntax(lines[0])) {
    return {
      title: cleanTitle,
      elements: parseTypeToFlowSyntax(lines[0], origin, theme),
    };
  }

  const cards = lines.slice(0, 15).map((line, idx) => {
    const text = line.replace(/^[-*#>\s]+/, '').trim();
    const isHeading = line.startsWith('#');
    return createExcalidrawElement({
      type: isHeading ? 'rectangle' : 'sticky',
      x: origin.x - 220 + (idx % 3) * 200,
      y: origin.y - 140 + Math.floor(idx / 3) * 124,
      width: 180,
      height: isHeading ? 76 : 104,
      text: text.slice(0, 140),
      strokeColor: isHeading ? (theme === 'dark' ? '#e5e7eb' : '#1e1e1e') : '#9c7813',
      backgroundColor: isHeading ? (theme === 'dark' ? '#25263b' : '#eef2ff') : '#fff3bf',
      fillStyle: 'solid',
      fontFamily: isHeading ? 2 : 1,
      fontSize: isHeading ? 15 : 14,
      borderRadius: 10,
    });
  });

  return { title: cleanTitle, elements: cards };
}
