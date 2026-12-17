import { inflateSync, unzlibSync, unzipSync, strFromU8 } from 'fflate';
import { ExcalidrawElement, Point } from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';

export interface MigratedBoardResult {
  format: 'miro' | 'lucid' | 'jamboard';
  title: string;
  elements: ExcalidrawElement[];
  shapeCount: number;
  arrowCount: number;
  summary: string;
}

function base64ToUint8Array(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(clean, 'base64'));
  }
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Decodes both uncompressed and standard raw-deflate compressed draw.io `<diagram>` XML payloads.
 * Supports multi-tab `<mxfile>` documents by merging all decoded `<mxGraphModel>` tabs.
 */
export function decodeCompressedDrawioPayload(xmlInput: string): string {
  const trimmed = xmlInput.trim();
  if (!trimmed) return '';
  if (trimmed.includes('<mxCell')) return trimmed;

  const diagramMatches = Array.from(trimmed.matchAll(/<diagram\b([^>]*)>([\s\S]*?)<\/diagram>/gi));
  if (diagramMatches.length === 0) return trimmed;

  const decodedModels: string[] = [];

  for (const m of diagramMatches) {
    const inner = (m[2] || '').trim();
    if (!inner) continue;

    if (inner.includes('<mxCell') || inner.includes('<mxGraphModel')) {
      decodedModels.push(inner);
      continue;
    }

    let decoded: string | null = null;

    // 1. Try plain URI decode
    try {
      const uriDecoded = decodeURIComponent(inner);
      if (uriDecoded.includes('<mxCell') || uriDecoded.includes('<mxGraphModel')) {
        decoded = uriDecoded;
      }
    } catch {
      // Not raw URI-encoded XML
    }

    // 2. Try base64 -> raw deflate (fflate inflateSync) -> URI decode (draw.io default)
    if (!decoded) {
      try {
        const compressedBytes = base64ToUint8Array(inner);
        let inflatedBytes: Uint8Array;
        try {
          inflatedBytes = inflateSync(compressedBytes);
        } catch {
          inflatedBytes = unzlibSync(compressedBytes);
        }
        const rawStr = strFromU8(inflatedBytes);
        try {
          const uriStr = decodeURIComponent(rawStr);
          if (uriStr.includes('<mxCell') || uriStr.includes('<mxGraphModel')) {
            decoded = uriStr;
          }
        } catch {
          if (rawStr.includes('<mxCell') || rawStr.includes('<mxGraphModel')) {
            decoded = rawStr;
          }
        }
      } catch {
        // Fallback: uncompressed base64 -> URI decode
        try {
          const plainBytes = base64ToUint8Array(inner);
          const text = strFromU8(plainBytes);
          const maybeUri = text.includes('<mxCell') ? text : decodeURIComponent(text);
          if (maybeUri.includes('<mxCell') || maybeUri.includes('<mxGraphModel')) {
            decoded = maybeUri;
          }
        } catch {
          // Unable to decode diagram payload
        }
      }
    }

    if (decoded) {
      decodedModels.push(decoded);
    }
  }

  if (decodedModels.length === 0) return trimmed;
  if (decodedModels.length === 1) return decodedModels[0];

  // Combine multiple diagram tabs under a single <mxfile> wrapper with offset cell IDs where needed
  return `<mxfile>\n${decodedModels
    .map((model, idx) => `<diagram id="tab_${idx + 1}" name="Page ${idx + 1}">${model}</diagram>`)
    .join('\n')}\n</mxfile>`;
}

function stripRichTextTags(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(cell);
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim().length > 0)) {
    rows.push(row);
  }
  return rows;
}

function isZipMagic(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

function extractFirstJsonFromZip(
  bytes: Uint8Array,
  preferredNames: string[]
): Record<string, unknown> | null {
  try {
    const entries = unzipSync(bytes);
    const names = Object.keys(entries);
    for (const pref of preferredNames) {
      const match = names.find((n) => n.toLowerCase().endsWith(pref.toLowerCase()));
      if (match) {
        const parsed = JSON.parse(strFromU8(entries[match])) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
    for (const n of names) {
      if (n.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(strFromU8(entries[n])) as Record<string, unknown>;
          if (parsed && typeof parsed === 'object') return parsed;
        } catch {
          // continue scanning archive
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

function resolveColorToken(raw: unknown, fallbackBg: string, fallbackStroke: string): { bg: string; stroke: string } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { bg: fallbackBg, stroke: fallbackStroke };
  }
  const lower = raw.trim().toLowerCase();
  const namedMap: Record<string, { bg: string; stroke: string }> = {
    yellow: { bg: '#FEF08A', stroke: '#CA8A04' },
    light_yellow: { bg: '#FEF08A', stroke: '#CA8A04' },
    green: { bg: '#BBF7D0', stroke: '#16A34A' },
    light_green: { bg: '#BBF7D0', stroke: '#16A34A' },
    blue: { bg: '#BFDBFE', stroke: '#2563EB' },
    light_blue: { bg: '#BFDBFE', stroke: '#2563EB' },
    pink: { bg: '#FBCFE8', stroke: '#DB2777' },
    light_pink: { bg: '#FBCFE8', stroke: '#DB2777' },
    violet: { bg: '#DDD6FE', stroke: '#7C3AED' },
    purple: { bg: '#DDD6FE', stroke: '#7C3AED' },
    orange: { bg: '#FED7AA', stroke: '#EA580C' },
    red: { bg: '#FECACA', stroke: '#DC2626' },
    cyan: { bg: '#A5F3FC', stroke: '#0891B2' },
    gray: { bg: '#E2E8F0', stroke: '#475569' },
  };
  if (namedMap[lower]) return namedMap[lower];
  if (lower.startsWith('#')) {
    return { bg: raw.trim(), stroke: fallbackStroke };
  }
  return { bg: fallbackBg, stroke: fallbackStroke };
}

function buildConnectorBetweenElements(
  id: string,
  src: ExcalidrawElement | undefined,
  tgt: ExcalidrawElement | undefined,
  label: string,
  strokeColor: string,
  dashed = false
): ExcalidrawElement {
  let sx = 120;
  let sy = 120;
  let ex = 260;
  let ey = 120;
  let startPort: 'top' | 'right' | 'bottom' | 'left' | undefined;
  let endPort: 'top' | 'right' | 'bottom' | 'left' | undefined;

  if (src && tgt) {
    const sb = getNormalizedBounds(src);
    const tb = getNormalizedBounds(tgt);
    const dx = tb.centerX - sb.centerX;
    const dy = tb.centerY - sb.centerY;
    startPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : dy >= 0 ? 'bottom' : 'top';
    endPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'left' : 'right') : dy >= 0 ? 'top' : 'bottom';
    sx = startPort === 'right' ? sb.maxX : startPort === 'left' ? sb.minX : sb.centerX;
    sy = startPort === 'bottom' ? sb.maxY : startPort === 'top' ? sb.minY : sb.centerY;
    ex = endPort === 'right' ? tb.maxX : endPort === 'left' ? tb.minX : tb.centerX;
    ey = endPort === 'bottom' ? tb.maxY : endPort === 'top' ? tb.minY : tb.centerY;
  }

  return createExcalidrawElement({
    id,
    type: 'arrow',
    x: sx,
    y: sy,
    width: ex - sx,
    height: ey - sy,
    points: [
      { x: 0, y: 0 },
      { x: ex - sx, y: ey - sy },
    ],
    text: label,
    strokeColor,
    strokeStyle: dashed ? 'dashed' : 'solid',
    arrowRouting: 'elbow',
    endArrowhead: 'arrow',
    startBinding: src ? { elementId: src.id, focus: 0, gap: 4, port: startPort } : null,
    endBinding: tgt ? { elementId: tgt.id, focus: 0, gap: 4, port: endPort } : null,
    roughness: 0,
  });
}

function normalizeElementOrigin(elements: ExcalidrawElement[], anchor: Point): ExcalidrawElement[] {
  if (elements.length === 0) return elements;
  let minX = Infinity;
  let minY = Infinity;
  for (const el of elements) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return elements;
  const dx = Math.round(anchor.x - minX);
  const dy = Math.round(anchor.y - minY);
  if (dx === 0 && dy === 0) return elements;
  return elements.map((el) => ({
    ...el,
    x: Math.round(el.x + dx),
    y: Math.round(el.y + dy),
  }));
}

/**
 * Parses Miro `.rtb` ZIP backups, Miro REST API JSON (`items` / `widgets` / `data`),
 * or Miro CSV sticky-note exports into Velum elements.
 */
export function parseMiroBoardToElements(
  input: string | Uint8Array,
  anchor: Point = { x: 120, y: 100 },
  theme: 'light' | 'dark' = 'light',
  titleFallback = 'Imported Miro Board'
): MigratedBoardResult {
  const defaultStroke = theme === 'dark' ? '#E2E8F0' : '#1E293B';
  let jsonDoc: Record<string, unknown> | null = null;
  let textInput = '';

  if (input instanceof Uint8Array) {
    if (isZipMagic(input)) {
      jsonDoc = extractFirstJsonFromZip(input, ['board.json', 'widgets.json', 'items.json', 'data.json']);
      if (!jsonDoc) {
        throw new Error('Could not find JSON board data inside Miro .rtb/.zip archive.');
      }
    } else {
      textInput = strFromU8(input);
    }
  } else {
    textInput = input;
  }

  if (!jsonDoc && textInput.trim().startsWith('{')) {
    jsonDoc = JSON.parse(textInput) as Record<string, unknown>;
  }

  if (jsonDoc) {
    const rawItems = (
      Array.isArray(jsonDoc.items)
        ? jsonDoc.items
        : Array.isArray(jsonDoc.widgets)
        ? jsonDoc.widgets
        : Array.isArray(jsonDoc.data)
        ? jsonDoc.data
        : Array.isArray(jsonDoc.objects)
        ? jsonDoc.objects
        : []
    ) as Array<Record<string, unknown>>;

    if (rawItems.length === 0) {
      throw new Error('No Miro items/widgets found in JSON payload.');
    }

    const elements: ExcalidrawElement[] = [];
    const byMiroId = new Map<string, ExcalidrawElement>();
    const rawConnectors: Array<Record<string, unknown>> = [];

    rawItems.forEach((item, idx) => {
      const itemType = String(item.type || '').toLowerCase();
      if (itemType === 'connector' || itemType === 'line') {
        rawConnectors.push(item);
        return;
      }

      const id = String(item.id || `miro_${idx}`);
      const pos = (item.position && typeof item.position === 'object' ? item.position : {}) as Record<string, unknown>;
      const geo = (item.geometry && typeof item.geometry === 'object' ? item.geometry : {}) as Record<string, unknown>;
      const dataObj = (item.data && typeof item.data === 'object' ? item.data : {}) as Record<string, unknown>;
      const styleObj = (item.style && typeof item.style === 'object' ? item.style : {}) as Record<string, unknown>;

      const width = Math.max(80, Number(geo.width ?? item.width) || (itemType.includes('sticky') ? 190 : 180));
      const height = Math.max(48, Number(geo.height ?? item.height) || (itemType.includes('sticky') ? 160 : 90));
      const rawX = Number(pos.x ?? item.x) || idx * 220;
      const rawY = Number(pos.y ?? item.y) || 0;

      const text = stripRichTextTags(
        String(dataObj.content ?? dataObj.title ?? item.content ?? item.text ?? item.title ?? '')
      );
      const shapeStr = String(dataObj.shape || item.shape || '').toLowerCase();

      let velumType: ExcalidrawElement['type'] = 'rectangle';
      if (itemType.includes('sticky')) velumType = 'sticky';
      else if (itemType === 'frame') velumType = 'frame';
      else if (itemType === 'text') velumType = 'text';
      else if (shapeStr === 'circle' || shapeStr === 'ellipse' || shapeStr === 'round_rectangle') {
        velumType = shapeStr === 'round_rectangle' ? 'rectangle' : 'ellipse';
      } else if (shapeStr === 'rhombus' || shapeStr === 'diamond') {
        velumType = 'diamond';
      }

      const palette = resolveColorToken(
        styleObj.fillColor ?? dataObj.color ?? item.color,
        velumType === 'sticky' ? '#FEF08A' : velumType === 'frame' || velumType === 'text' ? 'transparent' : '#FFFFFF',
        defaultStroke
      );

      const el = createExcalidrawElement({
        id: `miro_${id}`,
        type: velumType,
        x: Math.round(rawX - width / 2),
        y: Math.round(rawY - height / 2),
        width: Math.round(width),
        height: Math.round(height),
        text,
        frameName: velumType === 'frame' ? text || 'Miro Frame' : undefined,
        backgroundColor: palette.bg,
        strokeColor: String(styleObj.borderColor || styleObj.color || palette.stroke),
        fillStyle: palette.bg === 'transparent' ? 'hachure' : 'solid',
        roughness: 0,
        roundness: velumType === 'sticky' || shapeStr === 'round_rectangle',
        fontSize: Number(styleObj.fontSize) || 14,
      });

      byMiroId.set(id, el);
      elements.push(el);
    });

    const positionedShapes = normalizeElementOrigin(elements, anchor);
    const positionedMap = new Map(positionedShapes.map((el) => [el.id.replace(/^miro_/, ''), el]));

    let arrowCount = 0;
    rawConnectors.forEach((conn, idx) => {
      const startItem = (conn.startItem && typeof conn.startItem === 'object' ? conn.startItem : {}) as Record<string, unknown>;
      const endItem = (conn.endItem && typeof conn.endItem === 'object' ? conn.endItem : {}) as Record<string, unknown>;
      const src = startItem.id ? positionedMap.get(String(startItem.id)) : undefined;
      const tgt = endItem.id ? positionedMap.get(String(endItem.id)) : undefined;
      const captions = Array.isArray(conn.captions) ? conn.captions : [];
      const captionText = stripRichTextTags(
        String((captions[0] as { content?: string })?.content || conn.caption || conn.text || '')
      );
      const styleObj = (conn.style && typeof conn.style === 'object' ? conn.style : {}) as Record<string, unknown>;
      const arrow = buildConnectorBetweenElements(
        `miro_edge_${String(conn.id || idx)}`,
        src,
        tgt,
        captionText,
        String(styleObj.strokeColor || defaultStroke),
        String(styleObj.strokeStyle || '').toLowerCase() === 'dashed'
      );
      positionedShapes.push(arrow);
      arrowCount++;
    });

    const shapeCount = positionedShapes.length - arrowCount;
    const title = String(jsonDoc.title || jsonDoc.name || titleFallback);
    return {
      format: 'miro',
      title,
      elements: positionedShapes,
      shapeCount,
      arrowCount,
      summary: `Imported ${shapeCount} Miro nodes/stickies & ${arrowCount} connectors`,
    };
  }

  // Fallback: Miro CSV Sticky Note Export
  const rows = parseCsvRows(textInput);
  if (rows.length < 1) {
    throw new Error('Could not parse Miro JSON, .rtb, or CSV sticky notes.');
  }
  const header = rows[0].map((c) => c.trim().toLowerCase());
  const hasHeader = header.some((h) => h.includes('content') || h.includes('sticky') || h.includes('text') || h.includes('color'));
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const contentCol = Math.max(0, header.findIndex((h) => h.includes('content') || h.includes('text') || h.includes('sticky')));
  const colorCol = header.findIndex((h) => h.includes('color'));

  const stickies: ExcalidrawElement[] = dataRows
    .map((cols, idx) => {
      const content = (cols[contentCol] ?? cols[0] ?? '').trim();
      if (!content) return null;
      const col = idx % 4;
      const rowIdx = Math.floor(idx / 4);
      const palette = resolveColorToken(colorCol >= 0 ? cols[colorCol] : 'yellow', '#FEF08A', '#CA8A04');
      return createExcalidrawElement({
        id: `miro_csv_${idx}`,
        type: 'sticky',
        x: anchor.x + col * 224,
        y: anchor.y + rowIdx * 184,
        width: 196,
        height: 156,
        text: content,
        backgroundColor: palette.bg,
        strokeColor: palette.stroke,
        fillStyle: 'solid',
        roughness: 0,
      });
    })
    .filter((x): x is ExcalidrawElement => Boolean(x));

  if (stickies.length === 0) {
    throw new Error('No Miro sticky notes found in CSV.');
  }

  return {
    format: 'miro',
    title: titleFallback,
    elements: stickies,
    shapeCount: stickies.length,
    arrowCount: 0,
    summary: `Imported ${stickies.length} sticky notes from Miro CSV`,
  };
}

/**
 * Parses Lucidchart / Lucidspark `.lucid` ZIP archives, Standard Import JSON,
 * or Lucidchart CSV exports (`Id,Name,Shape Library,...,Line Source,Line Destination`).
 */
export function parseLucidBoardToElements(
  input: string | Uint8Array,
  anchor: Point = { x: 120, y: 100 },
  theme: 'light' | 'dark' = 'light',
  titleFallback = 'Imported Lucid Board'
): MigratedBoardResult {
  const defaultStroke = theme === 'dark' ? '#E2E8F0' : '#1E293B';
  let jsonDoc: Record<string, unknown> | null = null;
  let textInput = '';

  if (input instanceof Uint8Array) {
    if (isZipMagic(input)) {
      jsonDoc = extractFirstJsonFromZip(input, ['document.json', 'page.json', 'pages.json', 'board.json']);
      if (!jsonDoc) {
        throw new Error('Could not find document.json inside .lucid archive.');
      }
    } else {
      textInput = strFromU8(input);
    }
  } else {
    textInput = input;
  }

  if (!jsonDoc && textInput.trim().startsWith('{')) {
    jsonDoc = JSON.parse(textInput) as Record<string, unknown>;
  }

  if (jsonDoc) {
    const pages = Array.isArray(jsonDoc.pages) ? (jsonDoc.pages as Array<Record<string, unknown>>) : [jsonDoc];
    const elements: ExcalidrawElement[] = [];
    const linesQueue: Array<Record<string, unknown>> = [];

    pages.forEach((page, pageIdx) => {
      const pageOffsetX = pageIdx * 1100;
      const shapes = (
        Array.isArray(page.shapes)
          ? page.shapes
          : Array.isArray(page.items)
          ? page.items
          : Array.isArray(page.nodes)
          ? page.nodes
          : []
      ) as Array<Record<string, unknown>>;

      const lines = (Array.isArray(page.lines) ? page.lines : Array.isArray(page.edges) ? page.edges : []) as Array<
        Record<string, unknown>
      >;
      linesQueue.push(...lines);

      shapes.forEach((shape, idx) => {
        const id = String(shape.id || `lucid_${pageIdx}_${idx}`);
        const bbox = (shape.boundingBox && typeof shape.boundingBox === 'object'
          ? shape.boundingBox
          : {}) as Record<string, unknown>;
        const style = (shape.style && typeof shape.style === 'object' ? shape.style : {}) as Record<string, unknown>;
        const fill = (style.fill && typeof style.fill === 'object' ? style.fill : {}) as Record<string, unknown>;
        const stroke = (style.stroke && typeof style.stroke === 'object' ? style.stroke : {}) as Record<string, unknown>;

        const x = Number(bbox.x ?? shape.x) || idx * 210;
        const y = Number(bbox.y ?? shape.y) || 0;
        const w = Math.max(64, Number(bbox.w ?? bbox.width ?? shape.width) || 172);
        const h = Math.max(44, Number(bbox.h ?? bbox.height ?? shape.height) || 88);

        let text = '';
        if (typeof shape.text === 'string') text = shape.text;
        else if (typeof shape.label === 'string') text = shape.label;
        else if (Array.isArray(shape.textAreas)) {
          text = shape.textAreas
            .map((ta) => String((ta as { text?: string })?.text || ''))
            .filter(Boolean)
            .join('\n');
        }
        text = stripRichTextTags(text);

        const shapeType = String(shape.type || shape.shapeType || '').toLowerCase();
        let velumType: ExcalidrawElement['type'] = 'rectangle';
        if (shapeType.includes('sticky')) velumType = 'sticky';
        else if (shapeType.includes('decision') || shapeType.includes('diamond')) velumType = 'diamond';
        else if (shapeType.includes('circle') || shapeType.includes('ellipse') || shapeType.includes('terminator')) velumType = 'ellipse';
        else if (shapeType.includes('container') || shapeType.includes('swimlane') || shapeType.includes('frame')) velumType = 'frame';

        const bgColor = String(fill.color || style.fillColor || shape.fillColor || (velumType === 'sticky' ? '#FEF08A' : '#FFFFFF'));

        elements.push(
          createExcalidrawElement({
            id: `lucid_${id}`,
            type: velumType,
            x: Math.round(x + pageOffsetX),
            y: Math.round(y),
            width: Math.round(w),
            height: Math.round(h),
            text,
            frameName: velumType === 'frame' ? text || 'Lucid Container' : undefined,
            backgroundColor: bgColor,
            strokeColor: String(stroke.color || style.strokeColor || defaultStroke),
            fillStyle: bgColor === 'transparent' ? 'hachure' : 'solid',
            roughness: 0,
            roundness: velumType === 'sticky' || shapeType.includes('round'),
          })
        );
      });
    });

    if (elements.length === 0) {
      throw new Error('No shapes found in Lucid JSON document.');
    }

    const normalized = normalizeElementOrigin(elements, anchor);
    const shapeById = new Map(normalized.map((el) => [el.id.replace(/^lucid_/, ''), el]));

    let arrowCount = 0;
    linesQueue.forEach((line, idx) => {
      const ep1 = (line.endpoint1 && typeof line.endpoint1 === 'object' ? line.endpoint1 : {}) as Record<string, unknown>;
      const ep2 = (line.endpoint2 && typeof line.endpoint2 === 'object' ? line.endpoint2 : {}) as Record<string, unknown>;
      const srcId = String(ep1.shapeId ?? line.from ?? line.source ?? '');
      const tgtId = String(ep2.shapeId ?? line.to ?? line.target ?? '');
      const src = shapeById.get(srcId);
      const tgt = shapeById.get(tgtId);
      const text = stripRichTextTags(String(line.text ?? line.label ?? ''));
      const arrow = buildConnectorBetweenElements(
        `lucid_edge_${String(line.id || idx)}`,
        src,
        tgt,
        text,
        defaultStroke,
        String(line.strokeStyle || '').toLowerCase() === 'dashed'
      );
      normalized.push(arrow);
      arrowCount++;
    });

    const shapeCount = normalized.length - arrowCount;
    return {
      format: 'lucid',
      title: String(jsonDoc.title || jsonDoc.name || titleFallback),
      elements: normalized,
      shapeCount,
      arrowCount,
      summary: `Imported ${shapeCount} Lucid shapes & ${arrowCount} connectors`,
    };
  }

  // Lucidchart CSV Export: Id, Name, Shape Library, ..., Text Area 1, Line Source, Line Destination
  const rows = parseCsvRows(textInput);
  if (rows.length < 2) {
    throw new Error('Could not parse Lucid JSON, .lucid archive, or CSV export.');
  }
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idIdx = header.indexOf('id');
  const nameIdx = header.indexOf('name');
  const textIdx = header.findIndex((h) => h.startsWith('text area'));
  const srcIdx = header.indexOf('line source');
  const dstIdx = header.indexOf('line destination');

  if (idIdx === -1) {
    throw new Error('CSV does not match Lucidchart format (missing "Id" column).');
  }

  const shapes: ExcalidrawElement[] = [];
  const csvEdges: Array<{ id: string; src: string; dst: string; label: string }> = [];
  const byId = new Map<string, ExcalidrawElement>();

  rows.slice(1).forEach((cols, rowNum) => {
    const id = (cols[idIdx] || `lucid_${rowNum}`).trim();
    const shapeName = (cols[nameIdx] || '').toLowerCase();
    const label = stripRichTextTags((cols[textIdx >= 0 ? textIdx : nameIdx] || '').trim());
    const src = srcIdx >= 0 ? (cols[srcIdx] || '').trim() : '';
    const dst = dstIdx >= 0 ? (cols[dstIdx] || '').trim() : '';

    if (shapeName === 'line' || (src && dst)) {
      csvEdges.push({ id, src, dst, label });
      return;
    }

    const col = shapes.length % 4;
    const r = Math.floor(shapes.length / 4);
    const type: ExcalidrawElement['type'] = shapeName.includes('decision')
      ? 'diamond'
      : shapeName.includes('terminator') || shapeName.includes('circle')
      ? 'ellipse'
      : shapeName.includes('sticky')
      ? 'sticky'
      : 'rectangle';

    const el = createExcalidrawElement({
      id: `lucid_${id}`,
      type,
      x: anchor.x + col * 240,
      y: anchor.y + r * 140,
      width: 176,
      height: type === 'sticky' ? 140 : 84,
      text: label || cols[nameIdx] || id,
      backgroundColor: type === 'sticky' ? '#FEF08A' : '#FFFFFF',
      strokeColor: defaultStroke,
      fillStyle: 'solid',
      roughness: 0,
    });
    byId.set(id, el);
    shapes.push(el);
  });

  csvEdges.forEach((edge, i) => {
    const arrow = buildConnectorBetweenElements(
      `lucid_edge_${edge.id || i}`,
      byId.get(edge.src),
      byId.get(edge.dst),
      edge.label,
      defaultStroke
    );
    shapes.push(arrow);
  });

  if (shapes.length === 0) {
    throw new Error('No shapes or connectors found in Lucidchart CSV.');
  }

  return {
    format: 'lucid',
    title: titleFallback,
    elements: shapes,
    shapeCount: shapes.length - csvEdges.length,
    arrowCount: csvEdges.length,
    summary: `Imported ${shapes.length - csvEdges.length} Lucid shapes & ${csvEdges.length} connectors from CSV`,
  };
}

/**
 * Parses Google Jamboard `.jam` ZIP packages or Google Takeout Jamboard JSON exports.
 */
export function parseJamboardToElements(
  input: string | Uint8Array,
  anchor: Point = { x: 120, y: 100 },
  theme: 'light' | 'dark' = 'light',
  titleFallback = 'Imported Jamboard'
): MigratedBoardResult {
  const defaultStroke = theme === 'dark' ? '#E2E8F0' : '#1E293B';
  let jsonDoc: Record<string, unknown> | null = null;
  let textInput = '';

  if (input instanceof Uint8Array) {
    if (isZipMagic(input)) {
      jsonDoc = extractFirstJsonFromZip(input, ['jam.json', 'frames.json', 'board.json', 'data.json']);
      if (!jsonDoc) {
        throw new Error('Could not find JSON Jamboard payload inside .jam archive.');
      }
    } else {
      textInput = strFromU8(input);
    }
  } else {
    textInput = input;
  }

  if (!jsonDoc && textInput.trim().startsWith('{')) {
    jsonDoc = JSON.parse(textInput) as Record<string, unknown>;
  }

  if (!jsonDoc) {
    throw new Error('Invalid Google Jamboard JSON / .jam file.');
  }

  const frames = (
    Array.isArray(jsonDoc.frames)
      ? jsonDoc.frames
      : Array.isArray(jsonDoc.pages)
      ? jsonDoc.pages
      : []
  ) as Array<Record<string, unknown>>;

  if (frames.length === 0) {
    throw new Error('No Jamboard frames found in payload.');
  }

  const elements: ExcalidrawElement[] = [];

  frames.forEach((frame, fIdx) => {
    const frameX = anchor.x + fIdx * 960;
    const frameY = anchor.y;
    const frameW = 880;
    const frameH = 540;

    elements.push(
      createExcalidrawElement({
        id: `jam_frame_${fIdx}`,
        type: 'frame',
        x: frameX,
        y: frameY,
        width: frameW,
        height: frameH,
        frameName: String(frame.title || `Jam Frame ${fIdx + 1}`),
        strokeColor: theme === 'dark' ? '#475569' : '#CBD5E1',
        backgroundColor: 'transparent',
        fillStyle: 'hachure',
      })
    );

    const stickies = (Array.isArray(frame.sticky_notes) ? frame.sticky_notes : []) as Array<Record<string, unknown>>;
    const items = (
      Array.isArray(frame.objects)
        ? frame.objects
        : Array.isArray(frame.items)
        ? frame.items
        : Array.isArray(frame.elements)
        ? frame.elements
        : []
    ) as Array<Record<string, unknown>>;

    const combined: Array<Record<string, unknown>> = [
      ...stickies.map((s) => ({ ...s, __kind: 'sticky' })),
      ...items,
    ];

    combined.forEach((item, idx) => {
      const kind = String(item.__kind || item.type || 'sticky').toLowerCase();
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const xPct = typeof item.x === 'number' && item.x <= 1 && item.x >= 0 ? item.x * frameW : null;
      const yPct = typeof item.y === 'number' && item.y <= 1 && item.y >= 0 ? item.y * frameH : null;

      const x = Math.round(frameX + (xPct ?? (typeof item.x === 'number' ? item.x : 36 + col * 204)));
      const y = Math.round(frameY + (yPct ?? (typeof item.y === 'number' ? item.y : 64 + row * 176)));
      const text = stripRichTextTags(String(item.text ?? item.content ?? ''));
      const palette = resolveColorToken(item.color ?? item.backgroundColor, '#FEF08A', defaultStroke);

      const type: ExcalidrawElement['type'] = kind.includes('text')
        ? 'text'
        : kind.includes('circle') || kind.includes('ellipse')
        ? 'ellipse'
        : kind.includes('shape') || kind.includes('rect')
        ? 'rectangle'
        : 'sticky';

      elements.push(
        createExcalidrawElement({
          id: `jam_${fIdx}_${idx}`,
          type,
          x,
          y,
          width: Math.max(80, Number(item.width) || 184),
          height: Math.max(40, Number(item.height) || (type === 'text' ? 56 : 152)),
          text,
          backgroundColor: type === 'text' ? 'transparent' : palette.bg,
          strokeColor: palette.stroke,
          fillStyle: type === 'text' ? 'hachure' : 'solid',
          roughness: 0,
          roundness: type === 'sticky',
        })
      );
    });
  });

  const title = String(jsonDoc.title || jsonDoc.name || titleFallback);
  return {
    format: 'jamboard',
    title,
    elements,
    shapeCount: elements.length,
    arrowCount: 0,
    summary: `Imported ${frames.length} Jamboard frame${frames.length === 1 ? '' : 's'} (${elements.length} elements)`,
  };
}

/**
 * Helper to detect whether raw file bytes are a binary ZIP archive (.rtb, .lucid, .jam).
 */
export function isBinaryZipArchive(bytes: Uint8Array, filename: string): boolean {
  const lower = filename.toLowerCase();
  return isZipMagic(bytes) || lower.endsWith('.rtb') || lower.endsWith('.lucid') || lower.endsWith('.jam');
}
