import { ExcalidrawElement, FillStyle, Point, RoughnessLevel } from '../types/excalidraw';
import { createExcalidrawElement, extractSceneFromCalqueSVG, getNormalizedBounds, parseMermaidToExcalidraw } from './excalidrawEngine';
import {
  looksLikePrismaSchema,
  looksLikeSQLDDL,
  parseJSONToDiagramElements,
  parsePrismaSchemaToElements,
  parseSQLDDLToElements,
} from './structuredParsers';

import {
  decodeCompressedDrawioPayload,
  parseJamboardToElements,
  parseLucidBoardToElements,
  parseMiroBoardToElements,
} from './boardMigrationImporters';

export interface InteropImportResult {
  format: 'excalidraw' | 'drawio' | 'mermaid' | 'sql' | 'prisma' | 'json' | 'miro' | 'lucid' | 'jamboard' | 'svg-scene';
  title: string;
  elements: ExcalidrawElement[];
  shapeCount: number;
  arrowCount: number;
  summary: string;
}

interface RawExcalidrawItem {
  id?: string;
  type?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  angle?: number;
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: string;
  strokeWidth?: number;
  strokeStyle?: string;
  roughness?: number;
  opacity?: number;
  text?: string;
  rawText?: string;
  containerId?: string | null;
  boundElements?: Array<{ id: string; type: string }> | null;
  points?: Array<[number, number] | Point>;
  startBinding?: { elementId?: string; focus?: number; gap?: number } | null;
  endBinding?: { elementId?: string; focus?: number; gap?: number } | null;
  startArrowhead?: string | null;
  endArrowhead?: string | null;
  roundness?: unknown;
  fontSize?: number;
  fontFamily?: number;
  textAlign?: 'left' | 'center' | 'right';
  name?: string;
  isDeleted?: boolean;
}

function mapExcalidrawFill(fill?: string): FillStyle {
  if (fill === 'solid' || fill === 'hachure' || fill === 'cross-hatch' || fill === 'zigzag' || fill === 'gradient') {
    return fill;
  }
  return 'hachure';
}

function mapExcalidrawArrowhead(head?: string | null): ExcalidrawElement['endArrowhead'] {
  if (!head) return null;
  if (head === 'triangle' || head === 'triangle_outline') return 'triangle';
  if (head === 'diamond' || head === 'diamond_outline') return 'diamond';
  if (head === 'dot' || head === 'circle' || head === 'circle_outline') return 'dot';
  if (head === 'bar') return 'bar';
  if (head === 'crowfoot_one_or_many' || head === 'crowfoot_many' || head === 'crowsfoot') return 'crowsfoot';
  return 'arrow';
}

/**
 * Parses standard `.excalidraw` v2 JSON files:
 * - Supports rectangle, diamond, ellipse, text, arrow, line, freedraw, frame
 * - Binds `containerId` text labels directly into parent shape `.text`
 * - Preserves colors, roughness, opacity, and arrow `startBinding`/`endBinding`
 */
export function parseExcalidrawFileEnhanced(
  jsonString: string,
  titleFallback = 'Imported Excalidraw'
): InteropImportResult {
  const parsed = JSON.parse(jsonString) as {
    type?: string;
    elements?: RawExcalidrawItem[];
    name?: string;
  };
  if (!parsed || parsed.type !== 'excalidraw' || !Array.isArray(parsed.elements)) {
    throw new Error('Invalid .excalidraw JSON file (expected { type: "excalidraw", elements: [...] }).');
  }

  const activeRaw = parsed.elements.filter((item) => item && !item.isDeleted);
  const boundTextByContainer = new Map<string, { text: string; fontSize?: number; textColor?: string }>();

  for (const item of activeRaw) {
    if (item.type === 'text' && item.containerId) {
      const label = (item.text ?? item.rawText ?? '').trim();
      const prev = boundTextByContainer.get(item.containerId);
      boundTextByContainer.set(item.containerId, {
        text: prev ? `${prev.text}\n${label}` : label,
        fontSize: item.fontSize ?? prev?.fontSize,
        textColor: item.strokeColor ?? prev?.textColor,
      });
    }
  }

  const oldToNewId = new Map<string, string>();
  activeRaw.forEach((item, idx) => {
    const rawId = item.id || `imp_${idx}_${Math.random().toString(36).slice(2, 6)}`;
    oldToNewId.set(rawId, rawId);
  });

  const elements: ExcalidrawElement[] = [];

  activeRaw.forEach((item, idx) => {
    // Bound container text is merged directly onto parent shape/arrow
    if (item.type === 'text' && item.containerId) {
      return;
    }

    const id = item.id || `imp_${idx}`;
    const supportedType = (
      item.type === 'rectangle' ||
      item.type === 'diamond' ||
      item.type === 'ellipse' ||
      item.type === 'text' ||
      item.type === 'arrow' ||
      item.type === 'line' ||
      item.type === 'freedraw' ||
      item.type === 'frame' ||
      item.type === 'sticky'
        ? item.type
        : 'rectangle'
    ) as ExcalidrawElement['type'];

    const boundText = boundTextByContainer.get(id);
    const points: Point[] | undefined = Array.isArray(item.points)
      ? item.points.map((pt) =>
          Array.isArray(pt) ? { x: Number(pt[0]) || 0, y: Number(pt[1]) || 0 } : { x: Number(pt.x) || 0, y: Number(pt.y) || 0 }
        )
      : undefined;

    const roughness = (item.roughness === 0 || item.roughness === 1 || item.roughness === 2
      ? item.roughness
      : 1) as RoughnessLevel;

    const el = createExcalidrawElement({
      id,
      type: supportedType,
      x: Number(item.x) || 0,
      y: Number(item.y) || 0,
      width: Number(item.width) || (supportedType === 'text' ? 140 : 160),
      height: Number(item.height) || (supportedType === 'text' ? 36 : 80),
      angle: Number(item.angle) || 0,
      strokeColor: item.strokeColor || '#1E293B',
      backgroundColor:
        item.backgroundColor && item.backgroundColor !== 'transparent'
          ? item.backgroundColor
          : supportedType === 'frame' || supportedType === 'text'
          ? 'transparent'
          : '#FFFFFF',
      fillStyle: mapExcalidrawFill(item.fillStyle),
      strokeWidth: Number(item.strokeWidth) || 2,
      strokeStyle:
        item.strokeStyle === 'dashed' || item.strokeStyle === 'dotted' ? item.strokeStyle : 'solid',
      roughness,
      opacity: typeof item.opacity === 'number' ? item.opacity : 100,
      roundness: Boolean(item.roundness ?? true),
      text: boundText?.text ?? item.text ?? '',
      textColor: boundText?.textColor,
      fontSize: boundText?.fontSize ?? item.fontSize ?? (supportedType === 'text' ? 18 : 15),
      fontFamily: item.fontFamily === 1 || item.fontFamily === 3 ? item.fontFamily : 2,
      textAlign: item.textAlign || 'center',
      frameName: supportedType === 'frame' ? item.name || item.text || 'Imported Frame' : undefined,
      points,
      startArrowhead: mapExcalidrawArrowhead(item.startArrowhead),
      endArrowhead:
        supportedType === 'arrow'
          ? item.endArrowhead === null
            ? null
            : mapExcalidrawArrowhead(item.endArrowhead || 'arrow')
          : null,
      startBinding: item.startBinding?.elementId
        ? {
            elementId: oldToNewId.get(item.startBinding.elementId) || item.startBinding.elementId,
            focus: item.startBinding.focus ?? 0,
            gap: item.startBinding.gap ?? 4,
          }
        : null,
      endBinding: item.endBinding?.elementId
        ? {
            elementId: oldToNewId.get(item.endBinding.elementId) || item.endBinding.elementId,
            focus: item.endBinding.focus ?? 0,
            gap: item.endBinding.gap ?? 4,
          }
        : null,
    });

    elements.push(el);
  });

  const arrowCount = elements.filter((e) => e.type === 'arrow' || e.type === 'line').length;
  const shapeCount = elements.length - arrowCount;

  return {
    format: 'excalidraw',
    title: parsed.name || titleFallback,
    elements,
    shapeCount,
    arrowCount,
    summary: `Imported ${shapeCount} shapes & ${arrowCount} bound arrows from .excalidraw`,
  };
}

/**
 * Safely strips HTML formatting tags (used inside draw.io mxCell `value` attributes)
 * without touching the DOM or executing any scripts.
 */
function stripHtmlToPlainText(raw: string): string {
  const decoded = raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');

  return decoded
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseXmlAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRegex.exec(tag)) !== null) {
    attrs[m[1]] = m[2] ?? m[3] ?? '';
  }
  return attrs;
}

function parseDrawioStyle(styleStr: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const part of styleStr.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) {
      map[trimmed] = '1';
    } else {
      map[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
    }
  }
  return map;
}

/**
 * Offline `.drawio` / `.xml` (`mxGraphModel` / `mxCell`) importer.
 * Extracts vertices, geometry, HTML-stripped labels, styles, and bound source/target edges.
 */
export function parseDrawioXmlToElements(
  xmlInput: string,
  anchor: Point = { x: 120, y: 100 },
  theme: 'light' | 'dark' = 'light',
  titleFallback = 'Imported draw.io Diagram'
): InteropImportResult {
  let workingXml = xmlInput.trim();
  if (!workingXml.includes('<mxCell')) {
    const decoded = decodeCompressedDrawioPayload(workingXml);
    if (decoded && decoded.includes('<mxCell')) {
      workingXml = decoded;
    }
  }

  if (!workingXml.includes('<mxCell')) {
    throw new Error(
      'Could not find <mxCell> nodes in this .drawio file (compressed or uncompressed).'
    );
  }

  interface RawCell {
    id: string;
    value: string;
    style: Record<string, string>;
    vertex: boolean;
    edge: boolean;
    source?: string;
    target?: string;
    parent?: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }

  const cells: RawCell[] = [];
  // Match both self-closing <mxCell .../> and <mxCell ...>...</mxCell>
  const cellRegex = /<mxCell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/mxCell>)/gi;
  let match: RegExpExecArray | null;

  while ((match = cellRegex.exec(workingXml)) !== null) {
    const attrs = parseXmlAttributes(match[1]);
    const inner = match[2] || '';
    const id = attrs.id;
    if (!id || id === '0' || id === '1') continue;

    const geoMatch = inner.match(/<mxGeometry\b([^>]*)/i);
    const geoAttrs = geoMatch ? parseXmlAttributes(geoMatch[1]) : {};

    cells.push({
      id,
      value: stripHtmlToPlainText(attrs.value || ''),
      style: parseDrawioStyle(attrs.style || ''),
      vertex: attrs.vertex === '1',
      edge: attrs.edge === '1' || Boolean(attrs.source && attrs.target),
      source: attrs.source,
      target: attrs.target,
      parent: attrs.parent,
      x: Number(geoAttrs.x) || 0,
      y: Number(geoAttrs.y) || 0,
      width: Number(geoAttrs.width) || 150,
      height: Number(geoAttrs.height) || 72,
    });
  }

  if (cells.length === 0) {
    throw new Error('No importable vertices or connectors found in .drawio XML.');
  }

  const defaultStroke = theme === 'dark' ? '#E2E8F0' : '#1E293B';
  const defaultBg = theme === 'dark' ? '#1E293B' : '#FFFFFF';
  const vertexById = new Map<string, ExcalidrawElement>();
  const rawPosById = new Map<string, { absX: number; absY: number }>();

  // Resolve parent container offsets recursively
  const cellMap = new Map(cells.map((c) => [c.id, c]));
  const getAbsOffset = (cell: RawCell): { x: number; y: number } => {
    let ax = cell.x;
    let ay = cell.y;
    let curParent = cell.parent;
    let guard = 0;
    while (curParent && curParent !== '0' && curParent !== '1' && guard < 8) {
      const p = cellMap.get(curParent);
      if (!p) break;
      ax += p.x;
      ay += p.y;
      curParent = p.parent;
      guard++;
    }
    return { x: ax, y: ay };
  };

  // Compute bounding normalization so imported diagram sits cleanly at anchor
  const vertices = cells.filter((c) => c.vertex && !c.edge);
  let minRawX = Infinity;
  let minRawY = Infinity;
  for (const v of vertices) {
    const abs = getAbsOffset(v);
    rawPosById.set(v.id, { absX: abs.x, absY: abs.y });
    minRawX = Math.min(minRawX, abs.x);
    minRawY = Math.min(minRawY, abs.y);
  }
  if (!Number.isFinite(minRawX)) minRawX = 0;
  if (!Number.isFinite(minRawY)) minRawY = 0;

  const elements: ExcalidrawElement[] = [];

  for (const v of vertices) {
    const abs = rawPosById.get(v.id) || { absX: v.x, absY: v.y };
    const x = Math.round(anchor.x + (abs.absX - minRawX));
    const y = Math.round(anchor.y + (abs.absY - minRawY));
    const st = v.style;

    let type: ExcalidrawElement['type'] = 'rectangle';
    let shapeVariant: ExcalidrawElement['shapeVariant'];
    if (st.rhombus === '1' || st.shape === 'rhombus') {
      type = 'diamond';
    } else if (st.ellipse === '1' || st.shape === 'ellipse') {
      type = 'ellipse';
    } else if (st.shape === 'cylinder3' || st.shape === 'cylinder') {
      shapeVariant = 'cylinder';
    } else if (st.shape === 'cloud' || st.cloud === '1') {
      shapeVariant = 'cloud';
    } else if (st.swimlane === '1') {
      type = 'frame';
    } else if (st.text === '1') {
      type = 'text';
    }

    const fillColor =
      st.fillColor && st.fillColor !== 'none' && st.fillColor !== 'default'
        ? st.fillColor
        : type === 'frame' || type === 'text'
        ? 'transparent'
        : defaultBg;
    const strokeColor =
      st.strokeColor && st.strokeColor !== 'none' && st.strokeColor !== 'default'
        ? st.strokeColor
        : defaultStroke;

    const el = createExcalidrawElement({
      id: `drawio_${v.id}`,
      type,
      shapeVariant,
      x,
      y,
      width: Math.max(48, v.width),
      height: Math.max(32, v.height),
      text: v.value,
      frameName: type === 'frame' ? v.value || 'Container' : undefined,
      backgroundColor: fillColor,
      strokeColor,
      strokeStyle: st.dashed === '1' ? 'dashed' : 'solid',
      fillStyle: fillColor === 'transparent' ? 'hachure' : 'solid',
      roughness: 0,
      roundness: st.rounded === '1',
      fontSize: Number(st.fontSize) || 14,
    });

    vertexById.set(v.id, el);
    elements.push(el);
  }

  // Edges -> bound connectors
  const edges = cells.filter((c) => c.edge);
  let arrowCount = 0;

  for (const edge of edges) {
    const srcEl = edge.source ? vertexById.get(edge.source) : undefined;
    const tgtEl = edge.target ? vertexById.get(edge.target) : undefined;

    let sx = anchor.x + (edge.x - minRawX);
    let sy = anchor.y + (edge.y - minRawY);
    let ex = sx + 120;
    let ey = sy;
    let startPort: 'top' | 'right' | 'bottom' | 'left' | undefined;
    let endPort: 'top' | 'right' | 'bottom' | 'left' | undefined;

    if (srcEl && tgtEl) {
      const sb = getNormalizedBounds(srcEl);
      const tb = getNormalizedBounds(tgtEl);
      const dx = tb.centerX - sb.centerX;
      const dy = tb.centerY - sb.centerY;
      startPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : dy >= 0 ? 'bottom' : 'top';
      endPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'left' : 'right') : dy >= 0 ? 'top' : 'bottom';
      sx = startPort === 'right' ? sb.maxX : startPort === 'left' ? sb.minX : sb.centerX;
      sy = startPort === 'bottom' ? sb.maxY : startPort === 'top' ? sb.minY : sb.centerY;
      ex = endPort === 'right' ? tb.maxX : endPort === 'left' ? tb.minX : tb.centerX;
      ey = endPort === 'bottom' ? tb.maxY : endPort === 'top' ? tb.minY : tb.centerY;
    }

    const st = edge.style;
    const isLine = st.endArrow === 'none';

    const arrowEl = createExcalidrawElement({
      id: `drawio_edge_${edge.id}`,
      type: isLine ? 'line' : 'arrow',
      x: sx,
      y: sy,
      width: ex - sx,
      height: ey - sy,
      points: [
        { x: 0, y: 0 },
        { x: ex - sx, y: ey - sy },
      ],
      text: edge.value,
      strokeColor:
        st.strokeColor && st.strokeColor !== 'none' && st.strokeColor !== 'default'
          ? st.strokeColor
          : defaultStroke,
      strokeStyle: st.dashed === '1' ? 'dashed' : 'solid',
      arrowRouting: st.edgeStyle?.includes('orthogonal') || st.edgeStyle?.includes('elbow') ? 'elbow' : 'straight',
      endArrowhead: isLine ? null : 'arrow',
      startBinding: srcEl ? { elementId: srcEl.id, focus: 0, gap: 4, port: startPort } : null,
      endBinding: tgtEl ? { elementId: tgtEl.id, focus: 0, gap: 4, port: endPort } : null,
      roughness: 0,
    });
    elements.push(arrowEl);
    arrowCount++;
  }

  const shapeCount = elements.length - arrowCount;
  return {
    format: 'drawio',
    title: titleFallback,
    elements,
    shapeCount,
    arrowCount,
    summary: `Imported ${shapeCount} shapes & ${arrowCount} bound arrows from .drawio XML`,
  };
}

/**
 * Unified offline developer file importer:
 * Supports `.excalidraw`, `.drawio` / `.xml`, `.mmd` / `.mermaid`, `.sql`, `.prisma`, `.json`.
 */
export function importAnyDeveloperFile(
  filename: string,
  content: string | Uint8Array,
  anchor: Point = { x: 140, y: 120 },
  theme: 'light' | 'dark' = 'light'
): InteropImportResult {
  const cleanTitle = filename.replace(/\.[^/.]+$/, '').trim() || 'Imported Diagram';
  const lower = filename.toLowerCase();

  if (lower.endsWith('.rtb') || lower.includes('miro')) {
    return parseMiroBoardToElements(content, anchor, theme, cleanTitle);
  }
  if (lower.endsWith('.lucid') || lower.includes('lucid')) {
    return parseLucidBoardToElements(content, anchor, theme, cleanTitle);
  }
  if (lower.endsWith('.jam') || lower.includes('jamboard')) {
    return parseJamboardToElements(content, anchor, theme, cleanTitle);
  }

  const textContent =
    content instanceof Uint8Array ? new TextDecoder().decode(content) : content;
  const trimmed = textContent.trim();

  if (lower.endsWith('.svg') || trimmed.startsWith('<svg')) {
    const recovered = extractSceneFromCalqueSVG(textContent);
    if (recovered && recovered.elements.length > 0) {
      const arrowCount = recovered.elements.filter((e) => e.type === 'arrow' || e.type === 'line').length;
      return {
        format: 'svg-scene',
        title: recovered.title || cleanTitle,
        elements: recovered.elements,
        shapeCount: recovered.elements.length - arrowCount,
        arrowCount,
        summary: `Restored ${recovered.elements.length} editable elements from Calque SVG scene metadata`,
      };
    }
  }

  if (lower.endsWith('.drawio') || lower.endsWith('.xml') || trimmed.includes('<mxGraphModel') || trimmed.includes('<mxfile')) {
    return parseDrawioXmlToElements(textContent, anchor, theme, cleanTitle);
  }

  if (lower.endsWith('.excalidraw') || (lower.endsWith('.json') && /"type"\s*:\s*"excalidraw"/.test(textContent))) {
    return parseExcalidrawFileEnhanced(textContent, cleanTitle);
  }

  if (lower.endsWith('.csv')) {
    if (/^"?id"?\s*,\s*"?name"?\s*,\s*"?shape library"?/i.test(trimmed) || /line source/i.test(trimmed.split('\n')[0] || '')) {
      return parseLucidBoardToElements(trimmed, anchor, theme, cleanTitle);
    }
    return parseMiroBoardToElements(trimmed, anchor, theme, cleanTitle);
  }

  if (lower.endsWith('.prisma') || looksLikePrismaSchema(textContent)) {
    const els = parsePrismaSchemaToElements(textContent, anchor, theme);
    if (els.length === 0) throw new Error('No Prisma models found.');
    const arrowCount = els.filter((e) => e.type === 'arrow' || e.type === 'line').length;
    return {
      format: 'prisma',
      title: cleanTitle,
      elements: els,
      shapeCount: els.length - arrowCount,
      arrowCount,
      summary: `Imported ${els.length - arrowCount} Prisma ERD tables & ${arrowCount} relations`,
    };
  }

  if (lower.endsWith('.sql') || looksLikeSQLDDL(textContent)) {
    const els = parseSQLDDLToElements(textContent, anchor, theme);
    if (els.length === 0) throw new Error('No SQL CREATE TABLE statements found.');
    const arrowCount = els.filter((e) => e.type === 'arrow' || e.type === 'line').length;
    return {
      format: 'sql',
      title: cleanTitle,
      elements: els,
      shapeCount: els.length - arrowCount,
      arrowCount,
      summary: `Imported ${els.length - arrowCount} SQL ERD tables & ${arrowCount} FK arrows`,
    };
  }

  if (lower.endsWith('.mmd') || lower.endsWith('.mermaid') || /^\s*(?:flowchart|graph)\s+/i.test(trimmed)) {
    const els = parseMermaidToExcalidraw(textContent, { roughness: 1, fillStyle: 'solid' });
    if (els.length === 0) throw new Error('No Mermaid nodes could be parsed.');
    const arrowCount = els.filter((e) => e.type === 'arrow' || e.type === 'line').length;
    return {
      format: 'mermaid',
      title: cleanTitle,
      elements: els,
      shapeCount: els.length - arrowCount,
      arrowCount,
      summary: `Imported ${els.length - arrowCount} shapes & ${arrowCount} arrows from Mermaid`,
    };
  }

  if (lower.endsWith('.json') || trimmed.startsWith('{')) {
    if (/"frames"\s*:\s*\[/.test(trimmed) && (/"sticky_notes"/.test(trimmed) || /"objects"/.test(trimmed))) {
      return parseJamboardToElements(trimmed, anchor, theme, cleanTitle);
    }
    if (/"pages"\s*:\s*\[/.test(trimmed) && (/"shapes"/.test(trimmed) || /"boundingBox"/.test(trimmed))) {
      return parseLucidBoardToElements(trimmed, anchor, theme, cleanTitle);
    }
    if ((/"items"\s*:/.test(trimmed) || /"widgets"\s*:/.test(trimmed)) && (/sticky_note/.test(trimmed) || /"startItem"/.test(trimmed))) {
      return parseMiroBoardToElements(trimmed, anchor, theme, cleanTitle);
    }

    const els = parseJSONToDiagramElements(textContent, anchor, theme);
    if (els.length === 0) throw new Error('Invalid or empty JSON schema object.');
    const arrowCount = els.filter((e) => e.type === 'arrow' || e.type === 'line').length;
    return {
      format: 'json',
      title: cleanTitle,
      elements: els,
      shapeCount: els.length - arrowCount,
      arrowCount,
      summary: `Imported ${els.length - arrowCount} JSON entity nodes & ${arrowCount} edges`,
    };
  }

  throw new Error(
    `Unsupported format for "${filename}". Supported: .excalidraw, .drawio, .rtb (Miro), .lucid (Lucid), .jam (Jamboard), .csv, .xml, .mmd, .sql, .prisma, .json.`
  );
}
