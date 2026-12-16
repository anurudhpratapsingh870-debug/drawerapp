import type {
  ExcalidrawElement,
  ExcalidrawAppState,
  Point,
  RoughnessLevel,
  FillStyle,
  FontFamilyId,
  DiagramLayoutDirection,
} from '../types/excalidraw.ts';
import { computeConnectorGeometry, computePointOnConnector, getSpecializedShapeSVGPath } from './canvasProEngine.ts';
export { computeConnectorGeometry, computePointOnConnector };
import {
  getEffectiveFontSize,
  getShapeSafeTextBox,
  layoutRichTextLines,
  parseRichTextBlocks,
  resolveFontStack,
  stripRichMarkersToPlain,
  UNIFIED_TEXT_LINE_HEIGHT,
} from './richTextEngine.ts';
import { freedrawToSvgFragment } from './traceInkGeometry.ts';

export function resolveCanvasFontFamily(fontFamily?: FontFamilyId | number): string {
  return resolveFontStack(fontFamily);
}

/**
 * Deterministic hash seed from string id so Rough.js shapes never jitter across frames.
 */
export function hashStringSeed(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash % 2147483647) || 1;
}

/**
 * Factory for creating an official ExcalidrawElement with sensible defaults.
 */
export function createExcalidrawElement(
  partial: Partial<ExcalidrawElement> & Pick<ExcalidrawElement, 'type' | 'x' | 'y'>
): ExcalidrawElement {
  const id = partial.id || `el_${Math.random().toString(36).slice(2, 10)}`;
  return {
    ...partial,
    id,
    type: partial.type,
    x: partial.x,
    y: partial.y,
    width: partial.width ?? (partial.type === 'sticky' ? 180 : partial.type === 'frame' ? 520 : 160),
    height: partial.height ?? (partial.type === 'sticky' ? 160 : partial.type === 'frame' ? 340 : 84),
    angle: partial.angle ?? 0,
    strokeColor: partial.strokeColor ?? '#1e1e1e',
    backgroundColor:
      partial.backgroundColor ??
      (partial.type === 'sticky' ? '#fff3bf' : partial.type === 'frame' ? 'transparent' : '#e5dbff'),
    fillStyle: partial.fillStyle ?? (partial.type === 'sticky' ? 'solid' : 'hachure'),
    strokeWidth: partial.strokeWidth ?? 2,
    strokeStyle: partial.strokeStyle ?? 'solid',
    roughness: partial.roughness ?? 1,
    bowing: partial.bowing ?? 1,
    opacity: partial.opacity ?? 100,
    fillOpacity: partial.fillOpacity,
    borderRadius: partial.borderRadius,
    roundness: partial.roundness ?? true,
    seed: partial.seed ?? hashStringSeed(id),
    version: partial.version ?? 1,
    isDeleted: partial.isDeleted ?? false,
    text: partial.text ?? '',
    subtitle: partial.subtitle,
    iconKey: partial.iconKey,
    fontSize: partial.fontSize ?? (partial.type === 'text' ? 20 : 15),
    fontFamily: partial.fontFamily ?? 2,
    fontWeight: partial.fontWeight,
    fontStyle: partial.fontStyle,
    textAlign: partial.textAlign ?? 'center',
    verticalAlign: partial.verticalAlign,
    textColor: partial.textColor,
    points: partial.points,
    pointPressures: partial.pointPressures,
    isHighlighter: partial.isHighlighter,
    shapeVariant: partial.shapeVariant,
    controlPoint: partial.controlPoint ?? null,
    labelPosition: partial.labelPosition,
    animatedFlow: partial.animatedFlow,
    gradientEndColor: partial.gradientEndColor,
    gradientAngle: partial.gradientAngle,
    shadow: partial.shadow,
    tableData: partial.tableData,
    imageMask: partial.imageMask,
    imageCrop: partial.imageCrop,
    speakerNotes: partial.speakerNotes,
    mindmapParentId: partial.mindmapParentId,
    startBinding: partial.startBinding ?? null,
    endBinding: partial.endBinding ?? null,
    startArrowhead: partial.startArrowhead ?? null,
    endArrowhead: partial.endArrowhead ?? (partial.type === 'arrow' ? 'arrow' : null),
    arrowRouting: partial.arrowRouting ?? 'straight',
    groupIds: partial.groupIds,
    locked: partial.locked ?? false,
    name: partial.name,
    frameName: partial.frameName,
    slideOrder: partial.slideOrder,
    imageDataUrl: partial.imageDataUrl,
    votes: partial.votes,
    voteDots: partial.voteDots,
    reactions: partial.reactions,
    authorName: partial.authorName,
    ownerName: partial.ownerName,
    stageEmotion: partial.stageEmotion,
    stageTouchpoint: partial.stageTouchpoint,
    stagePainPoint: partial.stagePainPoint,
    priority: partial.priority,
    checklistItems: partial.checklistItems,
    calloutNumber: partial.calloutNumber,
    leaderOffset: partial.leaderOffset,
    description: partial.description,
    roleLayer: partial.roleLayer,
    docsUrl: partial.docsUrl,
    healthStatus: partial.healthStatus,
    swimlanes: partial.swimlanes,
    attachedToId: partial.attachedToId,
    attachOffset: partial.attachOffset,
    slaMetric: partial.slaMetric,
    tags: partial.tags,
    adrIds: partial.adrIds,
    linkTarget: partial.linkTarget,
  };
}

/**
 * Normalizes bounding box coordinates even if width or height is negative during drag.
 */
export function getNormalizedBounds(el: Pick<ExcalidrawElement, 'x' | 'y' | 'width' | 'height'>) {
  const minX = el.width < 0 ? el.x + el.width : el.x;
  const minY = el.height < 0 ? el.y + el.height : el.y;
  const width = Math.abs(el.width);
  const height = Math.abs(el.height);
  return {
    minX,
    minY,
    maxX: minX + width,
    maxY: minY + height,
    width,
    height,
    centerX: minX + width / 2,
    centerY: minY + height / 2,
  };
}

/**
 * Hit-testing logic for picking elements on the infinite canvas.
 */
export function hitTestElement(
  el: ExcalidrawElement,
  worldPoint: Point,
  tolerance = 8,
  allElements?: ExcalidrawElement[]
): boolean {
  if (el.isDeleted) return false;

  if (el.type === 'freedraw' && el.points && el.points.length > 0) {
    for (const pt of el.points) {
      const dx = worldPoint.x - (el.x + pt.x);
      const dy = worldPoint.y - (el.y + pt.y);
      if (Math.hypot(dx, dy) <= tolerance + 6) return true;
    }
    return false;
  }

  if (el.shapeVariant === 'alignment-scale') {
    const b = getNormalizedBounds(el);
    return (
      worldPoint.x >= b.minX - 24 - tolerance &&
      worldPoint.x <= b.maxX + 24 + tolerance &&
      worldPoint.y >= b.minY - 72 - tolerance &&
      worldPoint.y <= b.maxY + 48 + tolerance
    );
  }

  if ((el.type === 'arrow' || el.type === 'line') && el.points && el.points.length >= 2) {
    const geom = computeConnectorGeometry(el, allElements);
    const hitTol = tolerance + 6;
    if (el.arrowRouting === 'curved' || el.controlPoint) {
      const steps = 20;
      let prevPt = geom.start;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const omt = 1 - t;
        const pt = {
          x: omt * omt * geom.start.x + 2 * omt * t * geom.control.x + t * t * geom.end.x,
          y: omt * omt * geom.start.y + 2 * omt * t * geom.control.y + t * t * geom.end.y,
        };
        if (distanceToSegment(worldPoint, prevPt, pt) <= hitTol) return true;
        prevPt = pt;
      }
    } else if (el.arrowRouting === 'elbow' && geom.elbowPoints.length >= 2) {
      for (let i = 0; i < geom.elbowPoints.length - 1; i++) {
        if (distanceToSegment(worldPoint, geom.elbowPoints[i], geom.elbowPoints[i + 1]) <= hitTol) {
          return true;
        }
      }
    } else if (el.points.length > 2) {
      for (let i = 0; i < el.points.length - 1; i++) {
        const a = { x: el.x + el.points[i].x, y: el.y + el.points[i].y };
        const bPt = { x: el.x + el.points[i + 1].x, y: el.y + el.points[i + 1].y };
        if (distanceToSegment(worldPoint, a, bPt) <= hitTol) return true;
      }
    } else {
      const dist = distanceToSegment(worldPoint, geom.start, geom.end);
      if (dist <= hitTol) return true;
    }

    if (el.text && el.text.trim().length > 0) {
      const labelPt = computePointOnConnector(el, el.labelPosition ?? 0.5, allElements);
      const labelHalfW = Math.max(24, el.text.trim().length * 5);
      if (
        Math.abs(worldPoint.x - labelPt.x) <= labelHalfW + tolerance &&
        Math.abs(worldPoint.y - labelPt.y) <= 16 + tolerance
      ) {
        return true;
      }
    }
    return false;
  }

  const b = getNormalizedBounds(el);
  let testPt = worldPoint;
  if (el.angle) {
    const cos = Math.cos(-el.angle);
    const sin = Math.sin(-el.angle);
    const dx = worldPoint.x - b.centerX;
    const dy = worldPoint.y - b.centerY;
    testPt = {
      x: b.centerX + dx * cos - dy * sin,
      y: b.centerY + dx * sin + dy * cos,
    };
  }
  return (
    testPt.x >= b.minX - tolerance &&
    testPt.x <= b.maxX + tolerance &&
    testPt.y >= b.minY - tolerance &&
    testPt.y <= b.maxY + tolerance
  );
}

function distanceToSegment(p: Point, v: Point, w: Point): number {
  const l2 = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
  if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  const projX = v.x + t * (w.x - v.x);
  const projY = v.y + t * (w.y - v.y);
  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Parses Mermaid flowchart syntax (e.g. `graph TD` or `flowchart LR`, `A[Client] --> B{API Gateway}`)
 * into structured Excalidraw elements with automatic topological layout and arrow bindings.
 */
export function parseMermaidToExcalidraw(
  mermaidCode: string,
  options?: {
    roughness?: RoughnessLevel;
    fillStyle?: FillStyle;
    colorScheme?: 'pastel' | 'monochrome' | 'vibrant';
  }
): ExcalidrawElement[] {
  const lines = mermaidCode
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('%%'));

  let direction: DiagramLayoutDirection = 'TD';
  const headerMatch = lines[0]?.match(/^(?:graph|flowchart)\s+(TD|TB|LR|RL)/i);
  if (headerMatch) {
    const dir = headerMatch[1].toUpperCase();
    direction = dir === 'LR' || dir === 'RL' ? 'LR' : 'TD';
  }

  interface ParsedNode {
    id: string;
    label: string;
    shape: 'rectangle' | 'diamond' | 'ellipse';
    level: number;
    orderInLevel: number;
  }

  interface ParsedEdge {
    from: string;
    to: string;
    label?: string;
    dashed?: boolean;
  }

  const nodesMap = new Map<string, ParsedNode>();
  const edges: ParsedEdge[] = [];

  const ensureNode = (rawToken: string): string => {
    const token = rawToken.trim();
    // Match ID{Diamond}, ID([Ellipse]), ID((Ellipse)), ID[Rectangle]
    const match = token.match(/^([A-Za-z0-9_-]+)(?:\s*(\{\{?.*?\}?\}|\(\(.*?\)\)|\(\[.*?\]\)|\[.*?\]|\(.*?\)))?$/);
    if (!match) {
      const cleanId = token.replace(/[^A-Za-z0-9_-]/g, '') || 'Node';
      if (!nodesMap.has(cleanId)) {
        nodesMap.set(cleanId, {
          id: cleanId,
          label: token,
          shape: 'rectangle',
          level: 0,
          orderInLevel: 0,
        });
      }
      return cleanId;
    }

    const id = match[1];
    const bracketPart = match[2];
    let label = id;
    let shape: 'rectangle' | 'diamond' | 'ellipse' = 'rectangle';

    if (bracketPart) {
      if (bracketPart.startsWith('{')) {
        shape = 'diamond';
        label = bracketPart.replace(/^\{+|\}+$/g, '').trim();
      } else if (bracketPart.startsWith('((') || bracketPart.startsWith('([')) {
        shape = 'ellipse';
        label = bracketPart.replace(/^\(\(?\[?|\]?\)\)?$/g, '').trim();
      } else {
        shape = 'rectangle';
        label = bracketPart.replace(/^[\[\(]+|[\]\)]+$/g, '').trim();
      }
      label = label.replace(/^["']|["']$/g, '').replace(/<br\s*\/?>/gi, '\n').trim();
    }

    const existing = nodesMap.get(id);
    if (!existing) {
      nodesMap.set(id, { id, label, shape, level: 0, orderInLevel: 0 });
    } else if (bracketPart) {
      existing.label = label;
      existing.shape = shape;
    }
    return id;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^(?:graph|flowchart|subgraph|end|style|classDef)\b/i.test(line)) continue;

    // Match edge syntax: A[Label] -->|EdgeLabel| B[Label] or A -- EdgeLabel --> B or A -.-> B
    const edgeRegex =
      /^(.+?)\s*(?:--\s*([^-|>]+?)\s*-->|-\.->|==>|--+>\s*(?:\|([^|]+)\|)?)\s*(.+)$/;
    const m = line.match(edgeRegex);
    if (m) {
      const leftToken = m[1].trim();
      const edgeLabel = (m[2] || m[3] || '').trim();
      const rightToken = m[4].trim();
      const dashed = line.includes('-.->');
      const fromId = ensureNode(leftToken);
      const toId = ensureNode(rightToken);
      edges.push({
        from: fromId,
        to: toId,
        label: edgeLabel || undefined,
        dashed,
      });
    } else {
      ensureNode(line);
    }
  }

  // Compute topological depth levels
  const nodesList = Array.from(nodesMap.values());
  for (let iter = 0; iter < nodesList.length; iter++) {
    for (const edge of edges) {
      const fromNode = nodesMap.get(edge.from);
      const toNode = nodesMap.get(edge.to);
      if (fromNode && toNode && toNode.level <= fromNode.level) {
        toNode.level = Math.min(nodesList.length, fromNode.level + 1);
      }
    }
  }

  const levelBuckets = new Map<number, ParsedNode[]>();
  for (const node of nodesList) {
    const bucket = levelBuckets.get(node.level) || [];
    node.orderInLevel = bucket.length;
    bucket.push(node);
    levelBuckets.set(node.level, bucket);
  }

  const palettes = {
    pastel: ['#d0ebff', '#d3f9d8', '#e5dbff', '#fff3bf', '#ffd8a8', '#ffc9c9'],
    vibrant: ['#a5d8ff', '#b2f2bb', '#d0bfff', '#ffec99', '#ffc078', '#ffa8a8'],
    monochrome: ['#f1f3f5', '#e9ecef', '#dee2e6', '#f8f9fa'],
  };
  const activePalette = palettes[options?.colorScheme || 'pastel'];

  const elements: ExcalidrawElement[] = [];
  const nodeElementMap = new Map<string, ExcalidrawElement>();

  const startX = 160;
  const startY = 120;
  const gapX = direction === 'LR' ? 250 : 220;
  const gapY = direction === 'LR' ? 130 : 150;

  let colorIdx = 0;
  for (const [lvl, bucket] of levelBuckets.entries()) {
    bucket.forEach((node, idx) => {
      const offsetCenter = (idx - (bucket.length - 1) / 2);
      const x =
        direction === 'LR'
          ? startX + lvl * gapX
          : startX + 340 + offsetCenter * gapX;
      const y =
        direction === 'LR'
          ? startY + 220 + offsetCenter * gapY
          : startY + lvl * gapY;

      const width = node.shape === 'diamond' ? 170 : 168;
      const height = node.shape === 'diamond' ? 104 : 76;

      const el = createExcalidrawElement({
        id: `mermaid_node_${node.id}`,
        type: node.shape,
        x,
        y,
        width,
        height,
        text: node.label,
        backgroundColor: activePalette[colorIdx % activePalette.length],
        strokeColor: '#1e1e1e',
        roughness: options?.roughness ?? 1,
        fillStyle: options?.fillStyle ?? 'hachure',
      });
      colorIdx++;
      elements.push(el);
      nodeElementMap.set(node.id, el);
    });
  }

  // Create connecting arrows
  edges.forEach((edge, i) => {
    const fromEl = nodeElementMap.get(edge.from);
    const toEl = nodeElementMap.get(edge.to);
    if (!fromEl || !toEl) return;

    const fromBounds = getNormalizedBounds(fromEl);
    const toBounds = getNormalizedBounds(toEl);

    let sx = fromBounds.centerX;
    let sy = fromBounds.centerY;
    let ex = toBounds.centerX;
    let ey = toBounds.centerY;

    if (direction === 'LR') {
      sx = fromBounds.maxX + 4;
      ex = toBounds.minX - 4;
    } else {
      sy = fromBounds.maxY + 4;
      ey = toBounds.minY - 4;
    }

    const arrowEl = createExcalidrawElement({
      id: `mermaid_edge_${i}_${edge.from}_${edge.to}`,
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
      strokeStyle: edge.dashed ? 'dashed' : 'solid',
      strokeColor: '#1e1e1e',
      backgroundColor: 'transparent',
      roughness: options?.roughness ?? 1,
      startBinding: { elementId: fromEl.id, focus: 0, gap: 4 },
      endBinding: { elementId: toEl.id, focus: 0, gap: 4 },
      endArrowhead: 'arrow',
    });
    elements.push(arrowEl);
  });

  return elements;
}

/**
 * Serializes elements and appState into the official `.excalidraw` v2 JSON schema
 * compatible with https://excalidraw.com and https://github.com/excalidraw/excalidraw
 */
export function serializeToExcalidrawJSON(
  elements: ExcalidrawElement[],
  appState: Partial<ExcalidrawAppState>
): string {
  const payload = {
    type: 'excalidraw',
    version: 2,
    source: 'https://plus.excalidraw.com',
    elements: elements.filter((e) => !e.isDeleted),
    appState: {
      gridSize: appState.gridSize ?? null,
      viewBackgroundColor: appState.viewBackgroundColor ?? '#ffffff',
      theme: appState.theme ?? 'light',
    },
    files: {},
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parses an imported `.excalidraw` v2 JSON string and validates elements.
 */
export function parseExcalidrawJSON(jsonString: string): {
  elements: ExcalidrawElement[];
  appState: Partial<ExcalidrawAppState>;
} {
  const parsed = JSON.parse(jsonString);
  if (!parsed || parsed.type !== 'excalidraw' || !Array.isArray(parsed.elements)) {
    throw new Error('Invalid .excalidraw file format');
  }
  const elements: ExcalidrawElement[] = parsed.elements.map((raw: Partial<ExcalidrawElement>) =>
    createExcalidrawElement({
      ...raw,
      type: raw.type || 'rectangle',
      x: Number(raw.x) || 0,
      y: Number(raw.y) || 0,
    })
  );
  return {
    elements,
    appState: parsed.appState || {},
  };
}

export interface SmartSVGExportOptions {
  padding?: number;
  transparent?: boolean;
}

/**
 * Generates clean standalone vector SVG markup from Excalidraw elements,
 * supporting specialized shapes, 2-stop gradients, curved/elbow arrows,
 * rich arrowheads, native tables, and transparent/padded export regions.
 */
export function exportElementsToSVGString(
  elements: ExcalidrawElement[],
  viewBackgroundColor = '#ffffff',
  options?: SmartSVGExportOptions
): string {
  const visible = elements.filter((e) => !e.isDeleted);
  const pad = options?.padding ?? 40;
  const transparent = Boolean(options?.transparent);

  if (visible.length === 0) {
    const bgRect = transparent ? '' : `<rect width="100%" height="100%" fill="${viewBackgroundColor}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">${bgRect}</svg>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of visible) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }

  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.max(320, Math.ceil(maxX - minX + pad * 2));
  const vh = Math.max(220, Math.ceil(maxY - minY + pad * 2));
  const defs: string[] = [];

  const renderMultilineText = (
    text: string,
    cx: number,
    cy: number,
    fontSize: number,
    color: string,
    fontFamily?: FontFamilyId,
    options?: {
      boxWidth?: number;
      boxHeight?: number;
      boxX?: number;
      boxY?: number;
      textAlign?: 'left' | 'center' | 'right';
      verticalAlign?: 'top' | 'middle' | 'bottom';
      fontWeight?: 'normal' | 'bold';
      fontStyle?: 'normal' | 'italic';
      autoWidth?: boolean;
    }
  ) => {
    const blocks = parseRichTextBlocks(text);
    const maxW = options?.boxWidth ?? 600;
    const layout = layoutRichTextLines(blocks, maxW, fontSize, undefined, {
      autoWidth: options?.autoWidth,
    });
    const lh = layout.lineHeightPx;
    const resolvedFont = resolveCanvasFontFamily(fontFamily ?? 2).replace(/"/g, "'");
    const align = options?.textAlign || 'center';
    const anchor = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle';
    const textX =
      options?.boxX !== undefined && options?.boxWidth !== undefined
        ? align === 'left'
          ? options.boxX
          : align === 'right'
          ? options.boxX + options.boxWidth
          : options.boxX + options.boxWidth / 2
        : cx;

    const blockHeight = layout.lines.length * lh;
    let firstBaselineY = cy - ((layout.lines.length - 1) * lh) / 2 + fontSize * 0.35;
    if (options?.boxY !== undefined && options?.boxHeight !== undefined) {
      const va = options.verticalAlign || 'middle';
      const topY =
        va === 'top'
          ? options.boxY
          : va === 'bottom'
          ? options.boxY + Math.max(0, options.boxHeight - blockHeight)
          : options.boxY + Math.max(0, (options.boxHeight - blockHeight) / 2);
      firstBaselineY = topY + lh / 2 + fontSize * 0.35;
    }

    const weightAttr = options?.fontWeight === 'bold' ? '700' : '600';
    const styleAttr = options?.fontStyle === 'italic' ? ' font-style="italic"' : '';
    const tspans = layout.lines
      .map((line, idx) => {
        const prefix =
          line.isFirstLineOfBlock && line.blockKind === 'bullet'
            ? '• '
            : line.isFirstLineOfBlock && line.blockKind === 'numbered'
            ? `${line.numberLabel || '1.'} `
            : line.isFirstLineOfBlock && line.blockKind === 'checkbox'
            ? line.checked
              ? '☑ '
              : '☐ '
            : '';
        return `<tspan x="${textX}" dy="${idx === 0 ? 0 : lh}">${escapeXml(prefix + line.plainLineText)}</tspan>`;
      })
      .join('');
    return `<text x="${textX}" y="${firstBaselineY}" text-anchor="${anchor}" font-family="${resolvedFont}" font-size="${fontSize}" font-weight="${weightAttr}"${styleAttr} fill="${color}" aria-label="${escapeXml(stripRichMarkersToPlain(text))}">${tspans}</text>`;
  };

  const renderArrowheadSVG = (
    tip: Point,
    angle: number,
    headType: ExcalidrawElement['endArrowhead'],
    color: string,
    strokeWidth: number
  ) => {
    if (!headType) return '';
    const len = 12 + strokeWidth * 1.5;
    if (headType === 'dot') {
      return `<circle cx="${tip.x}" cy="${tip.y}" r="${Math.max(4, strokeWidth * 2)}" fill="${color}" />`;
    }
    if (headType === 'bar') {
      const p1x = tip.x - len * 0.55 * Math.cos(angle - Math.PI / 2);
      const p1y = tip.y - len * 0.55 * Math.sin(angle - Math.PI / 2);
      const p2x = tip.x - len * 0.55 * Math.cos(angle + Math.PI / 2);
      const p2y = tip.y - len * 0.55 * Math.sin(angle + Math.PI / 2);
      return `<line x1="${p1x}" y1="${p1y}" x2="${p2x}" y2="${p2y}" stroke="${color}" stroke-width="${strokeWidth + 0.5}" stroke-linecap="round" />`;
    }
    if (headType === 'diamond') {
      const backX = tip.x - len * 1.2 * Math.cos(angle);
      const backY = tip.y - len * 1.2 * Math.sin(angle);
      const side1X = tip.x - len * 0.6 * Math.cos(angle) + len * 0.38 * Math.cos(angle - Math.PI / 2);
      const side1Y = tip.y - len * 0.6 * Math.sin(angle) + len * 0.38 * Math.sin(angle - Math.PI / 2);
      const side2X = tip.x - len * 0.6 * Math.cos(angle) + len * 0.38 * Math.cos(angle + Math.PI / 2);
      const side2Y = tip.y - len * 0.6 * Math.sin(angle) + len * 0.38 * Math.sin(angle + Math.PI / 2);
      return `<polygon points="${tip.x},${tip.y} ${side1X},${side1Y} ${backX},${backY} ${side2X},${side2Y}" fill="${color}" />`;
    }
    if (headType === 'crowsfoot') {
      const baseX = tip.x - len * 0.9 * Math.cos(angle);
      const baseY = tip.y - len * 0.9 * Math.sin(angle);
      const w1x = tip.x + len * 0.45 * Math.cos(angle - Math.PI / 2);
      const w1y = tip.y + len * 0.45 * Math.sin(angle - Math.PI / 2);
      const w2x = tip.x + len * 0.45 * Math.cos(angle + Math.PI / 2);
      const w2y = tip.y + len * 0.45 * Math.sin(angle + Math.PI / 2);
      return `<path d="M ${baseX} ${baseY} L ${w1x} ${w1y} M ${baseX} ${baseY} L ${w2x} ${w2y} M ${baseX} ${baseY} L ${tip.x} ${tip.y}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" />`;
    }
    if (headType === 'one-mandatory') {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const px = Math.cos(angle - Math.PI / 2) * 7.5;
      const py = Math.sin(angle - Math.PI / 2) * 7.5;
      const b1x = tip.x - 5 * cos;
      const b1y = tip.y - 5 * sin;
      const b2x = tip.x - 10.5 * cos;
      const b2y = tip.y - 10.5 * sin;
      return `<path d="M ${b1x - px} ${b1y - py} L ${b1x + px} ${b1y + py} M ${b2x - px} ${b2y - py} L ${b2x + px} ${b2y + py}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" />`;
    }
    if (headType === 'one-optional') {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const px = Math.cos(angle - Math.PI / 2) * 7.5;
      const py = Math.sin(angle - Math.PI / 2) * 7.5;
      const bx = tip.x - 5 * cos;
      const by = tip.y - 5 * sin;
      const cx = tip.x - 13 * cos;
      const cy = tip.y - 13 * sin;
      const fillBg = transparent ? '#ffffff' : viewBackgroundColor;
      return `<path d="M ${bx - px} ${by - py} L ${bx + px} ${by + py}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" /><circle cx="${cx}" cy="${cy}" r="4.2" fill="${fillBg}" stroke="${color}" stroke-width="${strokeWidth}" />`;
    }
    if (headType === 'many-mandatory') {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const baseX = tip.x - len * 0.85 * cos;
      const baseY = tip.y - len * 0.85 * sin;
      const px = Math.cos(angle - Math.PI / 2);
      const py = Math.sin(angle - Math.PI / 2);
      const w1x = tip.x + px * len * 0.44;
      const w1y = tip.y + py * len * 0.44;
      const w2x = tip.x - px * len * 0.44;
      const w2y = tip.y - py * len * 0.44;
      const barX = tip.x - (len * 0.85 + 5) * cos;
      const barY = tip.y - (len * 0.85 + 5) * sin;
      return `<path d="M ${baseX} ${baseY} L ${w1x} ${w1y} M ${baseX} ${baseY} L ${w2x} ${w2y} M ${baseX} ${baseY} L ${tip.x} ${tip.y} M ${barX - px * 7.5} ${barY - py * 7.5} L ${barX + px * 7.5} ${barY + py * 7.5}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" />`;
    }
    if (headType === 'many-optional') {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const baseX = tip.x - len * 0.85 * cos;
      const baseY = tip.y - len * 0.85 * sin;
      const px = Math.cos(angle - Math.PI / 2);
      const py = Math.sin(angle - Math.PI / 2);
      const w1x = tip.x + px * len * 0.44;
      const w1y = tip.y + py * len * 0.44;
      const w2x = tip.x - px * len * 0.44;
      const w2y = tip.y - py * len * 0.44;
      const cx = tip.x - (len * 0.85 + 6.5) * cos;
      const cy = tip.y - (len * 0.85 + 6.5) * sin;
      const fillBg = transparent ? '#ffffff' : viewBackgroundColor;
      return `<path d="M ${baseX} ${baseY} L ${w1x} ${w1y} M ${baseX} ${baseY} L ${w2x} ${w2y} M ${baseX} ${baseY} L ${tip.x} ${tip.y}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" /><circle cx="${cx}" cy="${cy}" r="4.2" fill="${fillBg}" stroke="${color}" stroke-width="${strokeWidth}" />`;
    }
    const p1x = tip.x - len * Math.cos(angle - Math.PI / 6);
    const p1y = tip.y - len * Math.sin(angle - Math.PI / 6);
    const p2x = tip.x - len * Math.cos(angle + Math.PI / 6);
    const p2y = tip.y - len * Math.sin(angle + Math.PI / 6);
    if (headType === 'triangle') {
      return `<polygon points="${tip.x},${tip.y} ${p1x},${p1y} ${p2x},${p2y}" fill="${color}" />`;
    }
    return `<path d="M ${p1x} ${p1y} L ${tip.x} ${tip.y} L ${p2x} ${p2y}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" />`;
  };

  const bodyNodes = visible
    .map((el) => {
      const b = getNormalizedBounds(el);
      let fill = el.backgroundColor === 'transparent' ? 'none' : el.backgroundColor;
      if (el.fillStyle === 'gradient' && el.backgroundColor !== 'transparent') {
        const gradId = `grad_${el.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
        const endColor = el.gradientEndColor || '#ffffff';
        defs.push(
          `<linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${el.backgroundColor}" /><stop offset="100%" stop-color="${endColor}" /></linearGradient>`
        );
        fill = `url(#${gradId})`;
      }
      const rx = el.borderRadius !== undefined ? el.borderRadius : el.type === 'sticky' ? 6 : el.roundness ? 12 : 0;
      const rot = el.angle ? ` transform="rotate(${(el.angle * 180) / Math.PI} ${b.centerX} ${b.centerY})"` : '';
      const op = (el.opacity ?? 100) / 100;
      const fillOp = el.fillOpacity !== undefined ? ` fill-opacity="${el.fillOpacity / 100}"` : '';
      const dash =
        el.strokeStyle === 'dashed' || el.animatedFlow
          ? ' stroke-dasharray="10 6"'
          : el.strokeStyle === 'dotted'
          ? ' stroke-dasharray="3 6"'
          : '';

      if (el.type === 'frame') {
        const label = el.frameName
          ? `<text x="${b.minX + 4}" y="${b.minY - 8}" font-family="'Plus Jakarta Sans', sans-serif" font-size="13" font-weight="600" fill="#535f75">${escapeXml(el.frameName)}</text>`
          : '';
        return `<g opacity="${op}"${rot}><rect x="${b.minX}" y="${b.minY}" width="${b.width}" height="${b.height}" rx="10" fill="none" stroke="#9aa0a6" stroke-width="1.5" stroke-dasharray="8 6" />${label}</g>`;
      }

      if (el.type === 'arrow' || el.type === 'line') {
        const geom = computeConnectorGeometry(el);
        let pathD = `M ${geom.start.x} ${geom.start.y} L ${geom.end.x} ${geom.end.y}`;
        let endAngle = Math.atan2(geom.end.y - geom.start.y, geom.end.x - geom.start.x);
        let startAngle = Math.atan2(geom.start.y - geom.end.y, geom.start.x - geom.end.x);

        if (el.arrowRouting === 'curved') {
          pathD = `M ${geom.start.x} ${geom.start.y} Q ${geom.control.x} ${geom.control.y} ${geom.end.x} ${geom.end.y}`;
          endAngle = Math.atan2(geom.end.y - geom.control.y, geom.end.x - geom.control.x);
          startAngle = Math.atan2(geom.start.y - geom.control.y, geom.start.x - geom.control.x);
        } else if (el.arrowRouting === 'elbow') {
          pathD = geom.elbowPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
          const prev = geom.elbowPoints[geom.elbowPoints.length - 2];
          endAngle = Math.atan2(geom.end.y - prev.y, geom.end.x - prev.x);
          const next = geom.elbowPoints[1];
          startAngle = Math.atan2(geom.start.y - next.y, geom.start.x - next.x);
        }

        const endHead =
          el.type === 'arrow' ? renderArrowheadSVG(geom.end, endAngle, el.endArrowhead ?? 'arrow', el.strokeColor, el.strokeWidth) : '';
        const startHead =
          el.type === 'arrow' && el.startArrowhead
            ? renderArrowheadSVG(geom.start, startAngle, el.startArrowhead, el.strokeColor, el.strokeWidth)
            : '';

        let labelTag = '';
        if (el.text) {
          const lp = computePointOnConnector(el);
          const plain = stripRichMarkersToPlain(el.text);
          const lines = plain.split('\n');
          const fs = el.fontSize || 13;
          const longest = Math.max(...lines.map((l) => l.length));
          const pillW = Math.max(44, longest * (fs * 0.58) + 18);
          const pillH = Math.max(24, lines.length * fs * UNIFIED_TEXT_LINE_HEIGHT + 8);
          labelTag = `<rect x="${lp.x - pillW / 2}" y="${lp.y - pillH / 2}" width="${pillW}" height="${pillH}" rx="6" fill="${transparent ? '#ffffff' : viewBackgroundColor}" stroke="${el.strokeColor}" stroke-opacity="0.22" />${renderMultilineText(el.text, lp.x, lp.y, fs, el.textColor || el.strokeColor, el.fontFamily, { autoWidth: true })}`;
        }
        const isStraight = el.arrowRouting !== 'curved' && el.arrowRouting !== 'elbow' && !el.controlPoint;
        const bodyTag = isStraight
          ? `<line x1="${geom.start.x}" y1="${geom.start.y}" x2="${geom.end.x}" y2="${geom.end.y}" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" stroke-linecap="round"${dash} />`
          : `<path d="${pathD}" fill="none" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dash} />`;
        return `<g opacity="${op}">${bodyTag}${endHead}${startHead}${labelTag}</g>`;
      }

      if (el.type === 'freedraw' && el.points && el.points.length > 1) {
        return freedrawToSvgFragment(el, op);
      }

      if (el.type === 'table' && el.tableData) {
        const rows = el.tableData.rows;
        const rCount = Math.max(1, rows.length);
        const cCount = Math.max(1, rows[0]?.length || 1);
        const cw = b.width / cCount;
        const ch = b.height / rCount;
        const cells = rows
          .flatMap((row, rIdx) =>
            row.map((val, cIdx) => {
              const cx = b.minX + cIdx * cw;
              const cy = b.minY + rIdx * ch;
              const cellFill = rIdx === 0 && el.tableData?.headerRow ? '#eef2ff' : rIdx % 2 === 1 ? '#ffffff' : '#fafaf9';
              return `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${cellFill}" stroke="${el.strokeColor}" stroke-opacity="0.35" stroke-width="1" />${renderMultilineText(val, cx + cw / 2, cy + ch / 2, el.fontSize || 13, el.strokeColor, el.fontFamily)}`;
            })
          )
          .join('');
        return `<g opacity="${op}"${rot}>${cells}</g>`;
      }

      if (el.type === 'image' && el.imageDataUrl) {
        return `<image href="${el.imageDataUrl}" x="${b.minX}" y="${b.minY}" width="${b.width}" height="${b.height}" opacity="${op}"${rot} />`;
      }

      if (el.type === 'text') {
        const safe = getShapeSafeTextBox(el);
        const effSize = getEffectiveFontSize(el);
        return `<g opacity="${op}"${rot}>${
          el.text
            ? renderMultilineText(el.text, b.centerX, b.centerY, effSize, el.textColor || el.strokeColor, el.fontFamily, {
                boxX: safe.x,
                boxY: safe.y,
                boxWidth: safe.width,
                boxHeight: safe.height,
                textAlign: el.textAlign || 'left',
                verticalAlign: el.verticalAlign || 'top',
                fontWeight: el.fontWeight,
                fontStyle: el.fontStyle,
                autoWidth: Boolean(el.textAutoWidth),
              })
            : ''
        }</g>`;
      }

      let shapeTag = `<rect x="${b.minX}" y="${b.minY}" width="${b.width}" height="${b.height}" rx="${rx}" fill="${fill}"${fillOp} stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}"${dash} />`;
      if (el.shapeVariant) {
        const spec = getSpecializedShapeSVGPath(el.shapeVariant, b.minX, b.minY, b.width, b.height);
        const details = spec.detailPaths
          .map((d) => `<path d="${d}" fill="none" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" stroke-linecap="round" />`)
          .join('');
        shapeTag = `<path d="${spec.mainPath}" fill="${fill}"${fillOp} stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" stroke-linejoin="round"${dash} />${details}`;
      } else if (el.type === 'ellipse') {
        shapeTag = `<ellipse cx="${b.centerX}" cy="${b.centerY}" rx="${b.width / 2}" ry="${b.height / 2}" fill="${fill}"${fillOp} stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}"${dash} />`;
      } else if (el.type === 'diamond') {
        shapeTag = `<polygon points="${b.centerX},${b.minY} ${b.maxX},${b.centerY} ${b.centerX},${b.maxY} ${b.minX},${b.centerY}" fill="${fill}"${fillOp} stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" stroke-linejoin="round"${dash} />`;
      }

      const safe = getShapeSafeTextBox(el);
      const effSize = getEffectiveFontSize(el);
      const textTag = el.text
        ? renderMultilineText(el.text, b.centerX, b.centerY, effSize, el.textColor || el.strokeColor, el.fontFamily, {
            boxX: safe.x,
            boxY: safe.y,
            boxWidth: safe.width,
            boxHeight: safe.height,
            textAlign: el.textAlign || (el.type === 'sticky' ? 'left' : 'center'),
            verticalAlign: el.verticalAlign || (el.type === 'sticky' ? 'top' : 'middle'),
            fontWeight: el.fontWeight,
            fontStyle: el.fontStyle,
          })
        : '';
      return `<g opacity="${op}"${rot}>${shapeTag}${textTag}</g>`;
    })
    .join('\n  ');

  const defsBlock = defs.length > 0 ? `<defs>${defs.join('')}</defs>\n  ` : '';
  const bgBlock = transparent ? '' : `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${viewBackgroundColor}" />\n  `;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}">
  ${defsBlock}${bgBlock}${bodyNodes}
</svg>`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates deterministic local code for Wireframe-to-Code in the selected target language
 * (used both as instant local compiler and fallback if offline).
 */
export function generateLocalWireframeCode(
  elements: ExcalidrawElement[],
  targetLanguage: string,
  theme: 'light' | 'dark'
): string {
  const visible = elements.filter((e) => !e.isDeleted && e.type !== 'arrow' && e.type !== 'line');
  const labels = visible
    .map((e) => e.text?.trim())
    .filter((t): t is string => Boolean(t && t.length > 0));
  const primaryTitle = labels[0] || 'Velum Studio Interactive Workspace';
  const featureItems = labels.slice(1, 6);
  if (featureItems.length === 0) {
    featureItems.push('Real-time Collaboration', 'Infinite Spatial Canvas', 'Automated Workflows');
  }

  const isDark = theme === 'dark';

  if (targetLanguage === 'python-streamlit') {
    return `import streamlit as st
import pandas as pd

st.set_page_config(page_title="${primaryTitle}", layout="wide")

st.title("${primaryTitle}")
st.caption("Generated directly from your Velum Studio wireframe sketch")

col1, col2, col3 = st.columns(3)
${featureItems
  .map(
    (item, idx) => `with col${(idx % 3) + 1}:
    st.metric(label="${item}", value="${(idx + 1) * 24}%", delta="+12%")
    if st.button("Launch ${item}", key="btn_${idx}"):
        st.success("Triggered ${item} workflow!")`
  )
  .join('\n')}
`;
  }

  if (targetLanguage === 'vue3-tailwind') {
    return `<script setup lang="ts">
import { ref } from 'vue';

const activeTab = ref(0);
const items = ${JSON.stringify(featureItems)};
</script>

<template>
  <div class="min-h-screen ${isDark ? 'bg-neutral-950 text-white' : 'bg-neutral-50 text-neutral-900'} p-8">
    <header class="max-w-5xl mx-auto flex items-center justify-between border-b pb-5 mb-8">
      <h1 class="text-2xl font-bold tracking-tight">${primaryTitle}</h1>
      <button class="px-4 py-2 rounded-lg bg-[#6965db] text-white font-medium text-sm">
        Get Started
      </button>
    </header>
    <main class="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
      <div
        v-for="(item, idx) in items"
        :key="idx"
        @click="activeTab = idx"
        class="p-6 rounded-xl border cursor-pointer transition-all ${isDark ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200 shadow-sm'}"
      >
        <div class="text-xs font-mono uppercase text-[#6965db] mb-2">Module 0{{ idx + 1 }}</div>
        <h3 class="text-lg font-semibold mb-2">{{ item }}</h3>
        <p class="text-sm opacity-75">Compiled from Excalidraw+ wireframe node.</p>
      </div>
    </main>
  </div>
</template>`;
  }

  if (targetLanguage === 'react-tailwind' || targetLanguage === 'nextjs-app') {
    return `import React, { useState } from 'react';

export default function WireframeGeneratedView() {
  const [selectedModule, setSelectedModule] = useState<string>('${featureItems[0]}');
  const modules = ${JSON.stringify(featureItems)};

  return (
    <div className="min-h-screen ${isDark ? 'bg-neutral-950 text-neutral-100' : 'bg-neutral-50 text-neutral-900'} p-8 font-sans">
      <div className="max-w-5xl mx-auto">
        <header className="flex items-center justify-between pb-6 mb-8 border-b ${isDark ? 'border-neutral-800' : 'border-neutral-200'}">
          <div>
            <span className="text-xs font-mono text-[#6965db] uppercase tracking-wider">Wireframe to Code</span>
            <h1 className="text-2xl font-bold tracking-tight mt-1">${primaryTitle}</h1>
          </div>
          <button className="px-4 py-2 rounded-lg bg-[#6965db] hover:bg-[#5b57d1] text-white text-sm font-semibold transition-colors">
            Deploy Component
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {modules.map((mod, idx) => (
            <button
              key={mod}
              onClick={() => setSelectedModule(mod)}
              className={\`text-left p-6 rounded-xl border transition-all \${
                selectedModule === mod
                  ? 'border-[#6965db] ring-2 ring-[#6965db]/20'
                  : '${isDark ? 'border-neutral-800 bg-neutral-900' : 'border-neutral-200 bg-white'}'
              }\`}
            >
              <div className="text-xs font-mono text-neutral-400 mb-1">0{idx + 1}</div>
              <h3 className="text-base font-bold mb-2">{mod}</h3>
              <p className="text-xs text-neutral-500">Interactive block mapped from canvas geometry.</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}`;
  }

  const renderHtmlElementBlock = (el: ExcalidrawElement, idx: number) => {
    const label = (el.text || '').trim() || `Component ${idx + 1}`;
    const variant = el.shapeVariant;
    if (variant === 'wire-navbar') {
      return `<nav class="wf-nav"><strong>${label}</strong><div class="wf-nav-links"><span>Overview</span><span>Pricing</span><button type="button" onclick="document.getElementById('status').innerText='Signed in'">Sign in</button></div></nav>`;
    }
    if (variant === 'wire-input') {
      return `<label class="wf-field"><span>${label}</span><input type="text" placeholder="${label}" oninput="document.getElementById('status').innerText='Input: ' + this.value" /></label>`;
    }
    if (variant === 'wire-button') {
      return `<button type="button" class="wf-btn-primary" onclick="document.getElementById('status').innerText='Clicked: ${label.replace(/'/g, '')}'">${label}</button>`;
    }
    if (variant === 'wire-card') {
      return `<div class="wf-card"><div class="wf-card-kicker">CARD</div><h3>${label}</h3><p>Interactive card container mapped from wireframe.</p></div>`;
    }
    if (variant === 'status-badge') {
      return `<span class="wf-badge">${label}</span>`;
    }
    return `<div class="wf-card">
        <div class="wf-card-kicker">NODE 0${idx + 1}</div>
        <h3>${label}</h3>
        <p>Mapped from canvas geometry (${Math.round(Math.abs(el.width) || 160)}×${Math.round(Math.abs(el.height) || 84)}px).</p>
      </div>`;
  };

  const renderedBlocks =
    visible.length > 0
      ? visible
          .slice(0, 12)
          .sort((a, b) => a.y - b.y || a.x - b.x)
          .map((el, idx) => renderHtmlElementBlock(el, idx))
          .join('\n      ')
      : featureItems
          .map(
            (item, idx) => `<div class="wf-card">
        <div class="wf-card-kicker">NODE 0${idx + 1}</div>
        <h3>${item}</h3>
        <p>Interactive block ready from wireframe canvas.</p>
      </div>`
          )
          .join('\n      ');

  // Default: HTML5 + Tailwind CSS (renders directly inside live preview iframe even offline)
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: ${isDark ? '#0b0d12' : '#f8fafc'}; color: ${isDark ? '#f1f5f9' : '#0f172a'}; }
    .wf-shell { max-width: 780px; margin: 0 auto; }
    .wf-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 14px; margin-bottom: 16px; border-bottom: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'}; }
    .wf-kicker { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #6965db; font-family: ui-monospace, monospace; }
    .wf-header h1 { margin: 2px 0 0; font-size: 18px; line-height: 1.25; }
    .wf-status { font-size: 11px; font-family: ui-monospace, monospace; color: #10b981; min-height: 16px; margin-bottom: 10px; }
    .wf-stack { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; align-items: start; }
    .wf-nav { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-radius: 10px; border: 1px solid ${isDark ? '#273043' : '#cbd5e1'}; background: ${isDark ? '#131722' : '#ffffff'}; }
    .wf-nav-links { display: flex; align-items: center; gap: 12px; font-size: 12px; }
    .wf-nav-links button, .wf-btn-primary { padding: 8px 14px; border-radius: 8px; border: 0; background: #6965db; color: #ffffff; font-size: 12px; font-weight: 600; cursor: pointer; }
    .wf-btn-primary:hover { background: #5854cc; }
    .wf-field { display: flex; flex-direction: column; gap: 6px; font-size: 11px; font-weight: 600; }
    .wf-field input { padding: 8px 10px; border-radius: 8px; border: 1px solid ${isDark ? '#334155' : '#cbd5e1'}; background: ${isDark ? '#0f172a' : '#ffffff'}; color: inherit; font-size: 12px; }
    .wf-toggle { display: inline-flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; border: 1px solid ${isDark ? '#273043' : '#e2e8f0'}; background: ${isDark ? '#131722' : '#ffffff'}; font-size: 12px; cursor: pointer; }
    .wf-badge { display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 6px; background: ${isDark ? '#1e293b' : '#e0e7ff'}; color: ${isDark ? '#a5b4fc' : '#3730a3'}; font-size: 11px; font-weight: 600; width: fit-content; }
    .wf-card { padding: 14px; border-radius: 12px; border: 1px solid ${isDark ? '#273043' : '#e2e8f0'}; background: ${isDark ? '#131722' : '#ffffff'}; }
    .wf-card-kicker { font-size: 10px; font-family: ui-monospace, monospace; color: #6965db; margin-bottom: 4px; }
    .wf-card h3 { margin: 0 0 6px; font-size: 14px; }
    .wf-card p { margin: 0; font-size: 11.5px; opacity: 0.72; }
  </style>
</head>
<body>
  <div class="wf-shell">
    <header class="wf-header">
      <div>
        <div class="wf-kicker">LIVE WIREFRAME PREVIEW</div>
        <h1>${primaryTitle}</h1>
      </div>
      <button type="button" class="wf-btn-primary" onclick="document.getElementById('status').innerText = 'Action executed!'">
        Run Action
      </button>
    </header>
    <div id="status" class="wf-status"></div>
    <div class="wf-stack">
      ${renderedBlocks}
    </div>
  </div>
</body>
</html>`;
}

/**
 * Generates an Excalidraw+ Slide Deck Presentation file (.pptx.html / PowerPoint compatible XML slide deck)
 * from the canvas frames and elements.
 */
export function exportFramesToPresentationDeck(
  sceneTitle: string,
  elements: ExcalidrawElement[],
  viewBackgroundColor = '#ffffff'
): string {
  const frames = elements.filter((e) => !e.isDeleted && e.type === 'frame');
  const svgContent = exportElementsToSVGString(elements, viewBackgroundColor);

  const slideSections =
    frames.length > 0
      ? frames
          .map(
            (f, idx) => `
      <section class="slide">
        <div class="slide-header">
          <span class="slide-badge">SLIDE 0${idx + 1}</span>
          <h2>${escapeXml(f.frameName || `Slide ${idx + 1}`)}</h2>
        </div>
        <div class="slide-canvas">${svgContent}</div>
      </section>`
          )
          .join('\n')
      : `
      <section class="slide">
        <div class="slide-header">
          <span class="slide-badge">SLIDE 01</span>
          <h2>${escapeXml(sceneTitle)}</h2>
        </div>
        <div class="slide-canvas">${svgContent}</div>
      </section>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeXml(sceneTitle)} — Velum Studio Presentation Deck</title>
  <style>
    @page { size: landscape; margin: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #0b0d13; color: #0b0f19; margin: 0; padding: 24px; }
    .slide { background: ${viewBackgroundColor}; border-radius: 16px; padding: 32px; margin: 0 auto 32px auto; max-width: 1120px; box-shadow: 0 12px 32px rgba(0,0,0,0.35); page-break-after: always; }
    .slide-header { display: flex; align-items: center; gap: 12px; border-bottom: 1px solid #e1e6f0; padding-bottom: 12px; margin-bottom: 20px; }
    .slide-badge { background: #254edb; color: #fff; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; }
    .slide-canvas svg { width: 100%; height: auto; max-height: 540px; }
  </style>
</head>
<body>
  ${slideSections}
</body>
</html>`;
}

export type AutoLayoutPattern = 'horizontal' | 'vertical' | 'radial' | 'grid';

/**
 * Rearranges selected shapes (or all movable shapes if < 2 selected) into
 * a Horizontal Pipeline, Vertical Hierarchy, Radial Hub-and-Spoke, or Bento Grid.
 */
export function layoutElementsInPattern(
  elements: ExcalidrawElement[],
  selectedIds: string[],
  pattern: AutoLayoutPattern
): ExcalidrawElement[] {
  const movableCandidates = elements.filter(
    (e) =>
      !e.isDeleted &&
      !e.locked &&
      e.type !== 'frame' &&
      e.type !== 'arrow' &&
      e.type !== 'line' &&
      e.type !== 'freedraw'
  );
  const selectedMovable = movableCandidates.filter((e) => selectedIds.includes(e.id));
  const targets = selectedMovable.length >= 2 ? selectedMovable : movableCandidates;
  if (targets.length < 2) return elements;

  const targetIdSet = new Set(targets.map((t) => t.id));
  let minX = Infinity;
  let minY = Infinity;
  for (const t of targets) {
    const b = getNormalizedBounds(t);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
  }
  const startX = Number.isFinite(minX) ? minX : 140;
  const startY = Number.isFinite(minY) ? minY : 140;

  const positionMap = new Map<string, { x: number; y: number }>();

  if (pattern === 'horizontal') {
    let cursorX = startX;
    const gapX = 64;
    for (const t of targets) {
      const w = Math.abs(t.width) || 170;
      positionMap.set(t.id, { x: cursorX, y: startY });
      cursorX += w + gapX;
    }
  } else if (pattern === 'vertical') {
    let cursorY = startY;
    const gapY = 52;
    for (const t of targets) {
      const h = Math.abs(t.height) || 88;
      positionMap.set(t.id, { x: startX, y: cursorY });
      cursorY += h + gapY;
    }
  } else if (pattern === 'radial') {
    const center = targets[0];
    const centerX = startX + 260;
    const centerY = startY + 200;
    positionMap.set(center.id, {
      x: Math.round(centerX - Math.abs(center.width) / 2),
      y: Math.round(centerY - Math.abs(center.height) / 2),
    });
    const satellites = targets.slice(1);
    const radius = Math.max(210, satellites.length * 36);
    satellites.forEach((sat, idx) => {
      const angle = (idx / satellites.length) * Math.PI * 2 - Math.PI / 2;
      const sx = centerX + Math.cos(angle) * radius - Math.abs(sat.width) / 2;
      const sy = centerY + Math.sin(angle) * radius - Math.abs(sat.height) / 2;
      positionMap.set(sat.id, { x: Math.round(sx), y: Math.round(sy) });
    });
  } else {
    // grid
    const cols = Math.max(2, Math.ceil(Math.sqrt(targets.length)));
    const cellW = Math.max(...targets.map((t) => Math.abs(t.width) || 170)) + 44;
    const cellH = Math.max(...targets.map((t) => Math.abs(t.height) || 90)) + 36;
    targets.forEach((t, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      positionMap.set(t.id, {
        x: Math.round(startX + col * cellW),
        y: Math.round(startY + row * cellH),
      });
    });
  }

  return elements.map((el) => {
    if (!targetIdSet.has(el.id)) return el;
    const nextPos = positionMap.get(el.id);
    if (!nextPos) return el;
    return {
      ...el,
      x: nextPos.x,
      y: nextPos.y,
      width: Math.abs(el.width),
      height: Math.abs(el.height),
      version: el.version + 1,
    };
  });
}

/**
 * Converts CSV rows, Markdown pipe tables, or bulleted text lists into structured canvas elements.
 */
export function parseTableOrListToElements(
  rawInput: string,
  originX = 160,
  originY = 140
): ExcalidrawElement[] {
  const lines = rawInput
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^[-|:\s]+$/.test(l));

  if (lines.length === 0) return [];

  const isTable = lines.some((l) => l.includes(',') || l.includes('|') || l.includes('\t'));

  if (isTable) {
    const rows = lines.slice(0, 12).map((line) => {
      if (line.includes('|')) {
        return line
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
      }
      if (line.includes('\t')) {
        return line.split('\t').map((c) => c.trim());
      }
      return line.split(',').map((c) => c.trim());
    });

    const cellW = 175;
    const cellH = 56;
    const out: ExcalidrawElement[] = [];

    rows.forEach((cols, rIdx) => {
      cols.slice(0, 6).forEach((cellText, cIdx) => {
        const isHeader = rIdx === 0;
        out.push(
          createExcalidrawElement({
            id: `tbl_${Date.now()}_${rIdx}_${cIdx}`,
            type: 'rectangle',
            x: originX + cIdx * cellW,
            y: originY + rIdx * cellH,
            width: cellW,
            height: cellH,
            text: cellText || '—',
            strokeColor: isHeader ? '#1d5bff' : '#14171a',
            backgroundColor: isHeader ? '#dbe7ff' : rIdx % 2 === 1 ? '#ffffff' : '#f6f6f3',
            fillStyle: isHeader ? 'gradient' : 'solid',
            roughness: 0,
            roundness: false,
            fontSize: isHeader ? 15 : 14,
          })
        );
      });
    });

    return out;
  }

  // Bulleted or numbered list -> connected spatial cards
  const items = lines.slice(0, 12).map((l) => l.replace(/^[-*•\d.)+\s]+/, '').trim());
  const palette = [
    { stroke: '#1d5bff', bg: '#dbe7ff' },
    { stroke: '#168052', bg: '#d7f4e6' },
    { stroke: '#c97a16', bg: '#fef1d6' },
  ];
  const out: ExcalidrawElement[] = [];

  items.forEach((text, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const tone = palette[idx % palette.length];
    out.push(
      createExcalidrawElement({
        id: `lst_${Date.now()}_${idx}`,
        type: 'rectangle',
        x: originX + col * 230,
        y: originY + row * 120,
        width: 195,
        height: 86,
        text,
        strokeColor: tone.stroke,
        backgroundColor: tone.bg,
        fillStyle: 'gradient',
        roughness: 1,
      })
    );
  });

  return out;
}

export interface SceneAnalyticsSummary {
  totalElements: number;
  shapeCount: number;
  connectorCount: number;
  noteCount: number;
  frameCount: number;
  textNodeCount: number;
  totalWords: number;
  totalVotes: number;
  estimatedReadMinutes: number;
}

/**
 * Computes live spatial complexity, word counts, vote totals, and presentation pacing.
 */
export function computeSceneAnalytics(elements: ExcalidrawElement[]): SceneAnalyticsSummary {
  const active = elements.filter((e) => !e.isDeleted);
  let shapeCount = 0;
  let connectorCount = 0;
  let noteCount = 0;
  let frameCount = 0;
  let textNodeCount = 0;
  let totalWords = 0;
  let totalVotes = 0;

  for (const el of active) {
    if (el.type === 'rectangle' || el.type === 'diamond' || el.type === 'ellipse') shapeCount++;
    else if (el.type === 'arrow' || el.type === 'line') connectorCount++;
    else if (el.type === 'sticky') noteCount++;
    else if (el.type === 'frame') frameCount++;
    else if (el.type === 'text') textNodeCount++;

    if (el.text && el.text.trim()) {
      totalWords += el.text.trim().split(/\s+/).length;
    }
    if (el.frameName && el.frameName.trim()) {
      totalWords += el.frameName.trim().split(/\s+/).length;
    }
    if (el.votes && el.votes > 0) {
      totalVotes += el.votes;
    }
  }

  const estimatedReadMinutes = Math.max(
    1,
    Math.ceil((totalWords / 130) + active.length * 0.12 + frameCount * 0.5)
  );

  return {
    totalElements: active.length,
    shapeCount,
    connectorCount,
    noteCount,
    frameCount,
    textNodeCount,
    totalWords,
    totalVotes,
    estimatedReadMinutes,
  };
}

/**
 * Exports a structured executive Markdown specification document (.md) from the scene.
 */
export function exportSceneToMarkdownSpec(
  sceneTitle: string,
  elements: ExcalidrawElement[],
  comments: Array<{ resolved: boolean; messages: Array<{ author: string; text: string }> }> = []
): string {
  const active = elements.filter((e) => !e.isDeleted);
  const stats = computeSceneAnalytics(active);
  const frames = active.filter((e) => e.type === 'frame');
  const nodes = active.filter(
    (e) =>
      (e.type === 'rectangle' || e.type === 'diamond' || e.type === 'ellipse' || e.type === 'sticky') &&
      e.text?.trim()
  );
  const arrows = active.filter((e) => e.type === 'arrow');

  const lines: string[] = [
    `# ${sceneTitle}`,
    ``,
    `> Generated by **Velum Studio** · ${stats.totalElements} objects · ${stats.frameCount} slides · ~${stats.estimatedReadMinutes} min review`,
    ``,
    `## 1. Executive Summary & Canvas Inventory`,
    `- **Architectural Nodes**: ${stats.shapeCount}`,
    `- **Flow Connectors**: ${stats.connectorCount}`,
    `- **Workshop Notes**: ${stats.noteCount}`,
    `- **Total Prioritization Votes**: ${stats.totalVotes}`,
    ``,
  ];

  if (frames.length > 0) {
    lines.push(`## 2. Presentation Frames & Sections`);
    frames.forEach((f, idx) => {
      lines.push(`${idx + 1}. **${f.frameName || `Slide ${idx + 1}`}** (${Math.round(f.width)}×${Math.round(f.height)}px)`);
    });
    lines.push(``);
  }

  if (nodes.length > 0) {
    lines.push(`## 3. Components, Decision Gates & Notes`);
    nodes.forEach((n) => {
      const cleanLabel = (n.text || '').replace(/\r?\n/g, ' — ');
      const voteTag = n.votes && n.votes > 0 ? ` · **[+${n.votes} votes]**` : '';
      lines.push(`- **[${n.type.toUpperCase()}]** ${cleanLabel}${voteTag}`);
    });
    lines.push(``);
  }

  if (arrows.length > 0) {
    lines.push(`## 4. Relational Flows & Connections`);
    arrows.forEach((a, idx) => {
      const fromEl = a.startBinding ? active.find((e) => e.id === a.startBinding?.elementId) : null;
      const toEl = a.endBinding ? active.find((e) => e.id === a.endBinding?.elementId) : null;
      const fromName = fromEl?.text?.replace(/\r?\n/g, ' ') || 'Origin';
      const toName = toEl?.text?.replace(/\r?\n/g, ' ') || 'Target';
      const edgeLabel = a.text ? ` (${a.text})` : '';
      lines.push(`${idx + 1}. \`${fromName}\` $\\rightarrow$ \`${toName}\`${edgeLabel}`);
    });
    lines.push(``);
  }

  const openComments = comments.filter((c) => !c.resolved && c.messages.length > 0);
  if (openComments.length > 0) {
    lines.push(`## 5. Open Review Threads`);
    openComments.forEach((c, idx) => {
      const root = c.messages[0];
      lines.push(`- **Thread #${idx + 1}** (${root.author}): "${root.text}"`);
    });
    lines.push(``);
  }

  return lines.join('\n');
}

export type ExecutiveStampId = 'approved' | 'review' | 'p0' | 'compliant' | 'verified' | 'blocked';

/**
 * Creates a styled architectural status stamp element on the canvas.
 */
export function createExecutiveStampElement(
  stamp: ExecutiveStampId,
  x: number,
  y: number
): ExcalidrawElement {
  const presets: Record<
    ExecutiveStampId,
    { label: string; stroke: string; bg: string }
  > = {
    approved: { label: 'APPROVED\nReady for Release', stroke: '#168052', bg: '#d7f4e6' },
    review: { label: 'NEEDS REVIEW\nStakeholder Sign-Off', stroke: '#c97a16', bg: '#fef1d6' },
    p0: { label: 'PRIORITY P0\nCritical Path', stroke: '#d13b3b', bg: '#fde2e2' },
    compliant: { label: 'COMPLIANT\nAudit Verified', stroke: '#1d5bff', bg: '#dbe7ff' },
    verified: { label: 'VERIFIED\nSpec Locked', stroke: '#168052', bg: '#d7f4e6' },
    blocked: { label: 'BLOCKED\nDependency Pending', stroke: '#d13b3b', bg: '#fde2e2' },
  };
  const cfg = presets[stamp];
  return createExcalidrawElement({
    id: `stamp_${stamp}_${Date.now()}`,
    type: 'rectangle',
    x,
    y,
    width: 176,
    height: 64,
    text: cfg.label,
    strokeColor: cfg.stroke,
    backgroundColor: cfg.bg,
    fillStyle: 'gradient',
    strokeWidth: 2,
    roughness: 0,
    roundness: true,
    fontSize: 14,
  });
}


