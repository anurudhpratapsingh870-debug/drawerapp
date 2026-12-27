/**
 * Freeform Diagram JSON Engine
 *
 * Implements the exact Freeform Diagram JSON contract:
 *   - Shape (12 shapes + style overrides + modelRecordId + link)
 *   - Icon (sm | md | lg | xl, containerId)
 *   - Textbox (standalone Markdown text)
 *   - Group (container with optional title: { text, icon })
 *   - Divider (start/end/bend curve offset + legacy orientation compat)
 *   - Relationship (elbow/straight/arc, solid/dashed/dotted, 6 arrowheads + null)
 *
 * Includes strict runtime validation, named color palette + dark-mode luminance
 * adaptation, .eraserdiagram serialization (`freeform-diagram\n\n{json}`), and
 * deterministic SVG preview rendering.
 */

export const FREEFORM_SHAPES = [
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
] as const;

export type FreeformShapeKind = (typeof FREEFORM_SHAPES)[number];

export const FREEFORM_ICON_SIZES = ['sm', 'md', 'lg', 'xl'] as const;
export type FreeformIconSize = (typeof FREEFORM_ICON_SIZES)[number];

export const FREEFORM_ARROWHEADS = [
  'arrow',
  'bar',
  'dot',
  'triangle',
  'crowFootSingle',
  'crowFootMany',
] as const;
export type FreeformArrowhead = (typeof FREEFORM_ARROWHEADS)[number] | null;

export const FREEFORM_LINE_STYLES = ['solid', 'dashed', 'dotted'] as const;
export type FreeformLineStyle = (typeof FREEFORM_LINE_STYLES)[number];

export const FREEFORM_CONNECTOR_STYLES = ['elbow', 'straight', 'arc'] as const;
export type FreeformConnectorStyle = (typeof FREEFORM_CONNECTOR_STYLES)[number];

export const NAMED_DIAGRAM_COLORS = [
  'white',
  'yellow',
  'green',
  'blue',
  'purple',
  'red',
  'orange',
  'black',
  'teal',
  'gray',
  'lightblue',
] as const;

export type NamedDiagramColor = (typeof NAMED_DIAGRAM_COLORS)[number];

export interface FreeformTextRun {
  text: string;
}

export interface FreeformShapeElement {
  tag: 'Shape';
  id: string;
  shape: FreeformShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  icon?: string;
  texts?: FreeformTextRun[];
  containerId?: string;
  link?: string;
  modelRecordId?: string;
  corners?: 'sharp' | 'rounded' | 'pill';
  borderStyle?: FreeformLineStyle;
  borderWidth?: number;
  align?: 'left' | 'center' | 'right';
  iconSize?: FreeformIconSize;
  typeface?: 'rough' | 'clean' | 'mono';
  fontSize?: 'sm' | 'md' | 'lg' | number;
}

export interface FreeformIconElement {
  tag: 'Icon';
  id: string;
  icon: string;
  size: FreeformIconSize;
  x: number;
  y: number;
  color?: string;
  texts?: FreeformTextRun[];
  containerId?: string;
  link?: string;
  modelRecordId?: string;
}

export interface FreeformTextboxElement {
  tag: 'Textbox';
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  texts: FreeformTextRun[];
  containerId?: string;
  link?: string;
}

export interface FreeformGroupElement {
  tag: 'Group';
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  title?: { text: string; icon?: string };
  containerId?: string;
  link?: string;
}

export interface FreeformDividerElement {
  tag: 'Divider';
  id: string;
  x: number;
  y: number;
  start: [number, number];
  end: [number, number];
  bend?: number;
  label?: string;
  lineStyle?: FreeformLineStyle;
  color?: string;
  /** Legacy compatibility field accepted when start/end are omitted */
  orientation?: 'horizontal' | 'vertical';
  length?: number;
}

export interface FreeformRelationshipElement {
  tag: 'Relationship';
  id?: string;
  from: string;
  to: string;
  label?: string;
  color?: string;
  startArrowhead?: FreeformArrowhead;
  endArrowhead?: FreeformArrowhead;
  lineStyle?: FreeformLineStyle;
  connectorStyle?: FreeformConnectorStyle;
}

export type FreeformElement =
  | FreeformShapeElement
  | FreeformIconElement
  | FreeformTextboxElement
  | FreeformGroupElement
  | FreeformDividerElement
  | FreeformRelationshipElement;

export interface FreeformDiagram {
  title?: string;
  elements: FreeformElement[];
}

export interface FreeformValidationIssue {
  path: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ResolvedDiagramColor {
  stroke: string;
  fill: string;
  groupFill: string;
  text: string;
}

const LIGHT_PALETTE: Record<NamedDiagramColor, ResolvedDiagramColor> = {
  white: { stroke: '#b4b9c2', fill: '#ffffff', groupFill: 'rgba(255,255,255,0.92)', text: '#111827' },
  yellow: { stroke: '#a68219', fill: '#faf8f1', groupFill: 'rgba(250,248,241,0.55)', text: '#5c450a' },
  green: { stroke: '#2f7a4a', fill: '#f2f8f4', groupFill: 'rgba(242,248,244,0.55)', text: '#174428' },
  blue: { stroke: '#3b66b0', fill: '#f3f6fb', groupFill: 'rgba(243,246,251,0.55)', text: '#1e3a6d' },
  purple: { stroke: '#7e49ab', fill: '#f7f4fa', groupFill: 'rgba(247,244,250,0.55)', text: '#422261' },
  red: { stroke: '#b53838', fill: '#faf3f3', groupFill: 'rgba(250,243,243,0.55)', text: '#6e1c1c' },
  orange: { stroke: '#bd5c28', fill: '#faf4f0', groupFill: 'rgba(250,244,240,0.55)', text: '#6d3011' },
  black: { stroke: '#18181b', fill: '#f4f4f5', groupFill: 'rgba(244,244,245,0.65)', text: '#111827' },
  teal: { stroke: '#227873', fill: '#f2f8f8', groupFill: 'rgba(242,248,248,0.55)', text: '#134642' },
  gray: { stroke: '#6b7280', fill: '#f9fafb', groupFill: 'rgba(249,250,251,0.65)', text: '#1f2937' },
  lightblue: { stroke: '#2c7ea8', fill: '#f2f8fb', groupFill: 'rgba(242,248,251,0.55)', text: '#15445c' },
};

const DARK_PALETTE: Record<NamedDiagramColor, ResolvedDiagramColor> = {
  white: { stroke: '#94a3b8', fill: '#1e293b', groupFill: 'rgba(30,41,59,0.45)', text: '#f8fafc' },
  yellow: { stroke: '#facc15', fill: '#422006', groupFill: 'rgba(66,32,6,0.42)', text: '#fef08a' },
  green: { stroke: '#4ade80', fill: '#052e16', groupFill: 'rgba(5,46,22,0.45)', text: '#bbf7d0' },
  blue: { stroke: '#60a5fa', fill: '#172554', groupFill: 'rgba(23,37,84,0.45)', text: '#bfdbfe' },
  purple: { stroke: '#a78bfa', fill: '#2e1065', groupFill: 'rgba(46,16,101,0.45)', text: '#ddd6fe' },
  red: { stroke: '#f87171', fill: '#450a0a', groupFill: 'rgba(69,10,10,0.45)', text: '#fecaca' },
  orange: { stroke: '#fb923c', fill: '#431407', groupFill: 'rgba(67,20,7,0.45)', text: '#fed7aa' },
  black: { stroke: '#cbd5e1', fill: '#0f172a', groupFill: 'rgba(15,23,42,0.55)', text: '#f1f5f9' },
  teal: { stroke: '#2dd4bf', fill: '#042f2e', groupFill: 'rgba(4,47,46,0.45)', text: '#99f6e4' },
  gray: { stroke: '#94a3b8', fill: '#1e293b', groupFill: 'rgba(30,41,59,0.42)', text: '#e2e8f0' },
  lightblue: { stroke: '#38bdf8', fill: '#082f49', groupFill: 'rgba(8,47,73,0.45)', text: '#bae6fd' },
};

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.length === 6
      ? clean
      : null;
  if (!full || !/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/**
 * Resolves a named color or CSS hex color with automatic luminance adaptation for dark mode.
 */
export function resolveDiagramColor(
  color: string | undefined,
  theme: 'light' | 'dark' = 'light'
): ResolvedDiagramColor {
  const key = (color || 'white').trim().toLowerCase() as NamedDiagramColor;
  const palette = theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
  if (key in palette) return palette[key];

  const rgb = hexToRgb(key);
  if (rgb) {
    const [r, g, b] = rgb;
    if (theme === 'dark') {
      // Darken pastel fills and brighten strokes for crisp legibility on obsidian canvases
      return {
        stroke: rgbToHex(r + (255 - r) * 0.35, g + (255 - g) * 0.35, b + (255 - b) * 0.35),
        fill: rgbToHex(r * 0.24, g * 0.24, b * 0.24),
        groupFill: `rgba(${Math.round(r * 0.24)},${Math.round(g * 0.24)},${Math.round(b * 0.24)},0.45)`,
        text: '#f1f5f9',
      };
    }
    return {
      stroke: rgbToHex(r * 0.72, g * 0.72, b * 0.72),
      fill: rgbToHex(r + (255 - r) * 0.78, g + (255 - g) * 0.78, b + (255 - b) * 0.78),
      groupFill: `rgba(${r},${g},${b},0.16)`,
      text: '#0f172a',
    };
  }
  return palette.blue;
}

const VALID_SHAPES = new Set<string>(FREEFORM_SHAPES);
const VALID_ICON_SIZES = new Set<string>(FREEFORM_ICON_SIZES);
const VALID_ARROWHEADS = new Set<string>(FREEFORM_ARROWHEADS);
const VALID_LINE_STYLES = new Set<string>(FREEFORM_LINE_STYLES);
const VALID_CONN_STYLES = new Set<string>(FREEFORM_CONNECTOR_STYLES);

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/**
 * Validates raw Freeform Diagram JSON strictly, returning normalized diagram + typed diagnostics.
 */
export function validateFreeformDiagramJson(raw: unknown): {
  ok: boolean;
  diagram: FreeformDiagram | null;
  issues: FreeformValidationIssue[];
} {
  const issues: FreeformValidationIssue[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      diagram: null,
      issues: [{ path: '$', message: 'Freeform diagram must be a JSON object.', severity: 'error' }],
    };
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.elements)) {
    return {
      ok: false,
      diagram: null,
      issues: [{ path: '$.elements', message: 'Missing required "elements" array.', severity: 'error' }],
    };
  }

  const normalized: FreeformElement[] = [];
  const ids = new Set<string>();
  const groupIds = new Set<string>();

  obj.elements.forEach((entry, idx) => {
    const p = `$.elements[${idx}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      issues.push({ path: p, message: 'Element must be an object.', severity: 'error' });
      return;
    }
    const el = entry as Record<string, unknown>;
    const tag = String(el.tag || '');

    if (tag === 'Shape') {
      if (typeof el.id !== 'string' || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: 'Shape requires a non-empty string id.', severity: 'error' });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: 'error' });
        return;
      }
      const shape = String(el.shape || 'rectangle');
      if (!VALID_SHAPES.has(shape)) {
        issues.push({ path: `${p}.shape`, message: `Unsupported shape "${shape}".`, severity: 'error' });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...(el as unknown as FreeformShapeElement),
        tag: 'Shape',
        id: el.id,
        shape: shape as FreeformShapeKind,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
        width: isNum(el.width) && el.width > 0 ? el.width : 150,
        height: isNum(el.height) && el.height > 0 ? el.height : 60,
      });
      return;
    }

    if (tag === 'Icon') {
      if (typeof el.id !== 'string' || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: 'Icon requires a non-empty string id.', severity: 'error' });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: 'error' });
        return;
      }
      if (typeof el.icon !== 'string' || !el.icon.trim()) {
        issues.push({ path: `${p}.icon`, message: 'Icon requires an icon name.', severity: 'error' });
        return;
      }
      const size = String(el.size || 'md');
      if (!VALID_ICON_SIZES.has(size)) {
        issues.push({ path: `${p}.size`, message: `Invalid icon size "${size}". Use sm|md|lg|xl.`, severity: 'error' });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...(el as unknown as FreeformIconElement),
        tag: 'Icon',
        id: el.id,
        icon: el.icon,
        size: size as FreeformIconSize,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
      });
      return;
    }

    if (tag === 'Textbox') {
      if (typeof el.id !== 'string' || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: 'Textbox requires a non-empty string id.', severity: 'error' });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: 'error' });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...(el as unknown as FreeformTextboxElement),
        tag: 'Textbox',
        id: el.id,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
        width: isNum(el.width) && el.width > 0 ? el.width : 180,
        height: isNum(el.height) && el.height > 0 ? el.height : 48,
        texts: Array.isArray(el.texts) ? (el.texts as FreeformTextRun[]) : [],
      });
      return;
    }

    if (tag === 'Group') {
      if (typeof el.id !== 'string' || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: 'Group requires a non-empty string id.', severity: 'error' });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: 'error' });
        return;
      }
      ids.add(el.id);
      groupIds.add(el.id);
      normalized.push({
        ...(el as unknown as FreeformGroupElement),
        tag: 'Group',
        id: el.id,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
        width: isNum(el.width) && el.width > 0 ? el.width : 280,
        height: isNum(el.height) && el.height > 0 ? el.height : 180,
      });
      return;
    }

    if (tag === 'Divider') {
      if (typeof el.id !== 'string' || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: 'Divider requires a non-empty string id.', severity: 'error' });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: 'error' });
        return;
      }
      const x = isNum(el.x) ? el.x : 0;
      const y = isNum(el.y) ? el.y : 0;
      const len = isNum(el.length) && el.length > 0 ? el.length : 280;
      let start: [number, number] = [x, y];
      let end: [number, number] =
        el.orientation === 'horizontal' ? [x + len, y] : [x, y + len];
      if (Array.isArray(el.start) && el.start.length === 2 && isNum(el.start[0]) && isNum(el.start[1])) {
        start = [el.start[0], el.start[1]];
      }
      if (Array.isArray(el.end) && el.end.length === 2 && isNum(el.end[0]) && isNum(el.end[1])) {
        end = [el.end[0], el.end[1]];
      }
      const lineStyle = el.lineStyle !== undefined ? String(el.lineStyle) : 'dashed';
      if (!VALID_LINE_STYLES.has(lineStyle)) {
        issues.push({ path: `${p}.lineStyle`, message: `Invalid lineStyle "${lineStyle}".`, severity: 'error' });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...(el as unknown as FreeformDividerElement),
        tag: 'Divider',
        id: el.id,
        x,
        y,
        start,
        end,
        bend: isNum(el.bend) ? el.bend : 0,
        lineStyle: lineStyle as FreeformLineStyle,
      });
      return;
    }

    if (tag === 'Relationship') {
      if (typeof el.from !== 'string' || !el.from.trim() || typeof el.to !== 'string' || !el.to.trim()) {
        issues.push({ path: p, message: 'Relationship requires non-empty "from" and "to" element IDs.', severity: 'error' });
        return;
      }
      if (el.startArrowhead !== undefined && el.startArrowhead !== null && !VALID_ARROWHEADS.has(String(el.startArrowhead))) {
        issues.push({ path: `${p}.startArrowhead`, message: `Invalid arrowhead "${String(el.startArrowhead)}".`, severity: 'error' });
        return;
      }
      if (el.endArrowhead !== undefined && el.endArrowhead !== null && !VALID_ARROWHEADS.has(String(el.endArrowhead))) {
        issues.push({ path: `${p}.endArrowhead`, message: `Invalid arrowhead "${String(el.endArrowhead)}".`, severity: 'error' });
        return;
      }
      const lineStyle = el.lineStyle !== undefined ? String(el.lineStyle) : 'solid';
      if (!VALID_LINE_STYLES.has(lineStyle)) {
        issues.push({ path: `${p}.lineStyle`, message: `Invalid lineStyle "${lineStyle}".`, severity: 'error' });
        return;
      }
      const connStyle = el.connectorStyle !== undefined ? String(el.connectorStyle) : 'elbow';
      if (!VALID_CONN_STYLES.has(connStyle)) {
        issues.push({ path: `${p}.connectorStyle`, message: `Invalid connectorStyle "${connStyle}".`, severity: 'error' });
        return;
      }
      normalized.push({
        ...(el as unknown as FreeformRelationshipElement),
        tag: 'Relationship',
        from: el.from,
        to: el.to,
        startArrowhead: (el.startArrowhead ?? null) as FreeformArrowhead,
        endArrowhead: (el.endArrowhead === undefined ? 'arrow' : el.endArrowhead) as FreeformArrowhead,
        lineStyle: lineStyle as FreeformLineStyle,
        connectorStyle: connStyle as FreeformConnectorStyle,
      });
      return;
    }

    issues.push({
      path: `${p}.tag`,
      message: `Unknown element tag "${tag}". Expected Shape|Icon|Textbox|Group|Divider|Relationship.`,
      severity: 'error',
    });
  });

  // Cross-reference validation for containerId and Relationship endpoints
  normalized.forEach((el, idx) => {
    const p = `$.elements[${idx}]`;
    if ('containerId' in el && el.containerId && !groupIds.has(el.containerId)) {
      issues.push({
        path: `${p}.containerId`,
        message: `Container group "${el.containerId}" does not exist.`,
        severity: 'warning',
      });
    }
    if (el.tag === 'Relationship') {
      if (!ids.has(el.from)) {
        issues.push({ path: `${p}.from`, message: `Source element "${el.from}" does not exist.`, severity: 'error' });
      }
      if (!ids.has(el.to)) {
        issues.push({ path: `${p}.to`, message: `Target element "${el.to}" does not exist.`, severity: 'error' });
      }
    }
  });

  const hasErrors = issues.some((i) => i.severity === 'error');
  return {
    ok: !hasErrors,
    diagram: {
      title: typeof obj.title === 'string' ? obj.title : undefined,
      elements: normalized,
    },
    issues,
  };
}

/**
 * Serializes Freeform JSON in the exact Git Sync `.eraserdiagram` format:
 *   freeform-diagram\n\n{pretty JSON}
 */
export function serializeFreeformForEraserdiagram(diagram: FreeformDiagram): string {
  return `freeform-diagram\n\n${JSON.stringify(diagram, null, 2)}`;
}

/**
 * Parses a `.eraserdiagram` file containing a `freeform-diagram` header.
 */
export function parseFreeformEraserdiagram(raw: string): {
  ok: boolean;
  diagram: FreeformDiagram | null;
  issues: FreeformValidationIssue[];
} {
  const trimmed = raw.trim();
  const body = trimmed.replace(/^freeform-diagram\s*\r?\n\r?\n/i, '');
  try {
    const parsed = JSON.parse(body);
    return validateFreeformDiagramJson(parsed);
  } catch (err) {
    return {
      ok: false,
      diagram: null,
      issues: [
        {
          path: '$',
          message: `Invalid Freeform JSON: ${err instanceof Error ? err.message : 'parse error'}`,
          severity: 'error',
        },
      ],
    };
  }
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getElementBounds(el: FreeformElement): { x: number; y: number; w: number; h: number } | null {
  if (el.tag === 'Shape' || el.tag === 'Group' || el.tag === 'Textbox') {
    return { x: el.x, y: el.y, w: el.width, h: el.height };
  }
  if (el.tag === 'Icon') {
    const s = el.size === 'xl' ? 72 : el.size === 'lg' ? 56 : el.size === 'sm' ? 32 : 44;
    return { x: el.x, y: el.y, w: s, h: s };
  }
  if (el.tag === 'Divider') {
    const minX = Math.min(el.start[0], el.end[0]);
    const minY = Math.min(el.start[1], el.end[1]);
    return {
      x: minX,
      y: minY,
      w: Math.max(8, Math.abs(el.end[0] - el.start[0])),
      h: Math.max(8, Math.abs(el.end[1] - el.start[1])),
    };
  }
  return null;
}

/**
 * Deterministic SVG renderer for Freeform diagrams (used by `/api/render/elements`
 * and headless previews).
 */
export function renderFreeformToSvg(
  diagram: FreeformDiagram,
  options: { theme?: 'light' | 'dark'; background?: boolean } = {}
): string {
  const theme = options.theme === 'dark' ? 'dark' : 'light';
  const showBg = options.background !== false;
  const bg = theme === 'dark' ? '#0f1115' : '#ffffff';
  const ink = theme === 'dark' ? '#f8fafc' : '#0f172a';

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const boundsById = new Map<string, { x: number; y: number; w: number; h: number }>();

  for (const el of diagram.elements) {
    const b = getElementBounds(el);
    if (!b) continue;
    if ('id' in el && el.id) boundsById.set(el.id, b);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 640;
    maxY = 320;
  }
  const pad = 48;
  const vx = minX - pad;
  const vy = minY - pad - (diagram.title ? 28 : 0);
  const vw = Math.max(320, maxX - minX + pad * 2);
  const vh = Math.max(200, maxY - minY + pad * 2 + (diagram.title ? 28 : 0));

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}" font-family="Inter, system-ui, sans-serif">`,
    `<defs><marker id="ff-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${theme === 'dark' ? '#94a3b8' : '#334155'}"/></marker></defs>`,
  ];
  if (showBg) {
    parts.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${bg}"/>`);
  }
  if (diagram.title) {
    parts.push(
      `<text x="${vx + 24}" y="${vy + 32}" font-size="16" font-weight="600" fill="${ink}">${escapeXml(diagram.title)}</text>`
    );
  }

  // Layer 1: Groups
  for (const el of diagram.elements) {
    if (el.tag !== 'Group') continue;
    const c = resolveDiagramColor(el.color, theme);
    parts.push(
      `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="10" fill="${c.groupFill}" stroke="${c.stroke}" stroke-width="1.5" stroke-dasharray="6 4"/>`
    );
    if (el.title?.text) {
      parts.push(
        `<text x="${el.x + 12}" y="${el.y + 20}" font-size="12" font-weight="600" fill="${c.text}">${escapeXml(el.title.text)}</text>`
      );
    }
  }

  // Layer 2: Dividers
  for (const el of diagram.elements) {
    if (el.tag !== 'Divider') continue;
    const c = resolveDiagramColor(el.color || 'gray', theme);
    const [sx, sy] = el.start;
    const [ex, ey] = el.end;
    const mx = (sx + ex) / 2 + (el.bend || 0);
    const my = (sy + ey) / 2;
    const dash = el.lineStyle === 'dotted' ? '2 5' : el.lineStyle === 'solid' ? '' : '6 5';
    parts.push(
      `<path d="M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}" fill="none" stroke="${c.stroke}" stroke-width="1.5"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
    );
    if (el.label) {
      parts.push(
        `<text x="${mx}" y="${my - 6}" text-anchor="middle" font-size="11" fill="${c.stroke}">${escapeXml(el.label)}</text>`
      );
    }
  }

  // Layer 3: Shapes, Icons, Textboxes
  for (const el of diagram.elements) {
    if (el.tag === 'Shape') {
      const c = resolveDiagramColor(el.color, theme);
      const label = el.texts?.map((t) => t.text).join('\n') || '';
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      if (el.shape === 'diamond') {
        parts.push(
          `<polygon points="${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`
        );
      } else if (el.shape === 'oval' || el.shape === 'circle' || el.shape === 'ellipse') {
        parts.push(
          `<ellipse cx="${cx}" cy="${cy}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`
        );
      } else if (el.shape === 'cylinder') {
        const ry = Math.min(12, el.height * 0.18);
        parts.push(
          `<path d="M ${el.x} ${el.y + ry} L ${el.x} ${el.y + el.height - ry} A ${el.width / 2} ${ry} 0 0 0 ${el.x + el.width} ${el.y + el.height - ry} L ${el.x + el.width} ${el.y + ry} Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>` +
          `<ellipse cx="${cx}" cy="${el.y + ry}" rx="${el.width / 2}" ry="${ry}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`
        );
      } else {
        const rx = el.corners === 'sharp' ? 0 : el.corners === 'pill' ? el.height / 2 : 8;
        parts.push(
          `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${rx}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${el.borderWidth || 1.5}"/>`
        );
      }
      if (label) {
        parts.push(
          `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12" font-weight="500" fill="${c.text}">${escapeXml(label)}</text>`
        );
      }
    } else if (el.tag === 'Icon') {
      const b = boundsById.get(el.id)!;
      const c = resolveDiagramColor(el.color || 'teal', theme);
      const label = el.texts?.map((t) => t.text).join(' ') || el.icon;
      parts.push(
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>` +
        `<text x="${b.x + b.w / 2}" y="${b.y + b.h / 2 + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="${c.text}">${escapeXml(el.icon.slice(0, 4).toUpperCase())}</text>` +
        `<text x="${b.x + b.w / 2}" y="${b.y + b.h + 15}" text-anchor="middle" font-size="11" fill="${ink}">${escapeXml(label)}</text>`
      );
    } else if (el.tag === 'Textbox') {
      const text = el.texts.map((t) => t.text).join(' ');
      parts.push(
        `<text x="${el.x + 6}" y="${el.y + 18}" font-size="12" fill="${ink}">${escapeXml(text)}</text>`
      );
    }
  }

  // Layer 4: Relationships
  for (const el of diagram.elements) {
    if (el.tag !== 'Relationship') continue;
    const fromB = boundsById.get(el.from);
    const toB = boundsById.get(el.to);
    if (!fromB || !toB) continue;
    const c = resolveDiagramColor(el.color || 'gray', theme);
    const x1 = fromB.x + fromB.w / 2;
    const y1 = fromB.y + fromB.h / 2;
    const x2 = toB.x + toB.w / 2;
    const y2 = toB.y + toB.h / 2;
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    const d =
      el.connectorStyle === 'straight'
        ? `M ${x1} ${y1} L ${x2} ${y2}`
        : el.connectorStyle === 'arc'
        ? `M ${x1} ${y1} Q ${midX} ${Math.min(y1, y2) - 42} ${x2} ${y2}`
        : `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    const dash = el.lineStyle === 'dashed' ? '6 4' : el.lineStyle === 'dotted' ? '2 4' : '';
    parts.push(
      `<path d="${d}" fill="none" stroke="${c.stroke}" stroke-width="1.5"${dash ? ` stroke-dasharray="${dash}"` : ''}${el.endArrowhead ? ' marker-end="url(#ff-arrow)"' : ''}/>`
    );
    if (el.label) {
      parts.push(
        `<text x="${midX}" y="${midY - 6}" text-anchor="middle" font-size="11" fill="${ink}">${escapeXml(el.label)}</text>`
      );
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}
