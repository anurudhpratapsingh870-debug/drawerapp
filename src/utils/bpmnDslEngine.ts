/**
 * BPMN 2.0 DSL Engine (5th Eraser-parity DSL grammar: `bpmn-diagram`)
 *
 * Grammar rules:
 *   - direction right (default) | down
 *   - layout compact (default) | sequential
 *   - Global props: title, colorMode, styleMode, typeface, textSize, legend
 *   - Outermost `{ }` = Pool (supports color, icon, label)
 *   - Nested `{ }` = Lane (inherits pool color, supports icon, label)
 *   - Flow objects: `type: activity (default) | event | gateway`
 *   - Connections placed after pools/lanes (solid = sequence flow, dashed = message flow)
 *   - Connections targeting a pool or lane directly are ignored with a warning diagnostic
 */

import { resolveDiagramColor } from './freeformDiagramEngine.ts';

export type BpmnDirection = 'right' | 'down';
export type BpmnLayoutMode = 'compact' | 'sequential';
export type BpmnObjectKind = 'activity' | 'event' | 'gateway';

export interface BpmnDiagnostic {
  line: number;
  message: string;
  severity: 'error' | 'warning';
}

export interface BpmnFlowObject {
  id: string;
  label: string;
  kind: BpmnObjectKind;
  poolId: string;
  laneId: string;
  color?: string;
  icon?: string;
  link?: string;
  orderIndex: number;
}

export interface BpmnLane {
  id: string;
  name: string;
  label: string;
  poolId: string;
  color?: string;
  icon?: string;
  objects: BpmnFlowObject[];
}

export interface BpmnPool {
  id: string;
  name: string;
  label: string;
  color?: string;
  icon?: string;
  lanes: BpmnLane[];
}

export interface BpmnFlowConnection {
  id: string;
  from: string;
  to: string;
  flowType: 'sequence' | 'message';
  label?: string;
  color?: string;
  line: number;
}

export interface ParsedBpmnDiagram {
  title?: string;
  direction: BpmnDirection;
  layout: BpmnLayoutMode;
  colorMode: 'pastel' | 'bold' | 'outline';
  styleMode: 'shadow' | 'plain' | 'watercolor';
  typeface: 'rough' | 'clean' | 'mono';
  textSize: 'small' | 'medium' | 'large';
  legendPosition: string;
  legendItems: string[];
  pools: BpmnPool[];
  connections: BpmnFlowConnection[];
  diagnostics: BpmnDiagnostic[];
}

export interface LayoutBpmnRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutBpmnResult {
  width: number;
  height: number;
  pools: Array<BpmnPool & LayoutBpmnRect>;
  lanes: Array<BpmnLane & LayoutBpmnRect>;
  objects: Array<BpmnFlowObject & LayoutBpmnRect>;
  connections: Array<BpmnFlowConnection & { points: Array<[number, number]> }>;
}

function unquote(s: string): string {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

function parseProps(bracket: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!bracket) return out;
  const inner = bracket.trim().replace(/^\[|\]$/g, '');
  const parts: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '"' && inner[i - 1] !== '\\') inQ = !inQ;
    if (ch === ',' && !inQ) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur);
  for (const part of parts) {
    const colon = part.indexOf(':');
    if (colon < 1) continue;
    const k = part.slice(0, colon).trim().toLowerCase();
    const v = unquote(part.slice(colon + 1));
    out[k] = v;
  }
  return out;
}

function sanitizeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'node';
}

export function parseBpmnDsl(source: string): ParsedBpmnDiagram {
  const parsed: ParsedBpmnDiagram = {
    direction: 'right',
    layout: 'compact',
    colorMode: 'pastel',
    styleMode: 'shadow',
    typeface: 'rough',
    textSize: 'small',
    legendPosition: 'top-right',
    legendItems: [],
    pools: [],
    connections: [],
    diagnostics: [],
  };

  const lines = source.split(/\r?\n/);
  const poolNames = new Set<string>();
  const laneNames = new Set<string>();
  const objectByName = new Map<string, BpmnFlowObject>();

  let currentPool: BpmnPool | null = null;
  let currentLane: BpmnLane | null = null;
  let inLegend = false;
  let globalOrder = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i].replace(/\/\/.*$/, '').trim();
    if (!rawLine) continue;

    if (inLegend) {
      if (rawLine === '}') {
        inLegend = false;
        continue;
      }
      parsed.legendItems.push(rawLine);
      continue;
    }

    if (rawLine === '}') {
      if (currentLane) {
        currentLane = null;
      } else if (currentPool) {
        currentPool = null;
      } else {
        parsed.diagnostics.push({
          line: lineNum,
          message: 'Unexpected closing brace `}`.',
          severity: 'error',
        });
      }
      continue;
    }

    const legendOpen = rawLine.match(/^legend(?:\s*(\[.*\]))?\s*\{$/i);
    if (legendOpen) {
      const p = parseProps(legendOpen[1]);
      if (p.position) parsed.legendPosition = p.position;
      inLegend = true;
      continue;
    }

    const titleMatch = rawLine.match(/^title\s+(.+)$/i);
    if (titleMatch && !currentPool) {
      parsed.title = unquote(titleMatch[1]);
      continue;
    }

    const dirMatch = rawLine.match(/^direction\s+(right|down)$/i);
    if (dirMatch && !currentPool) {
      parsed.direction = dirMatch[1].toLowerCase() as BpmnDirection;
      continue;
    }

    const layoutMatch = rawLine.match(/^layout\s+(compact|sequential)$/i);
    if (layoutMatch && !currentPool) {
      parsed.layout = layoutMatch[1].toLowerCase() as BpmnLayoutMode;
      continue;
    }

    const cmMatch = rawLine.match(/^colorMode\s+(pastel|bold|outline)$/i);
    if (cmMatch && !currentPool) {
      parsed.colorMode = cmMatch[1].toLowerCase() as 'pastel' | 'bold' | 'outline';
      continue;
    }

    const smMatch = rawLine.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
    if (smMatch && !currentPool) {
      parsed.styleMode = smMatch[1].toLowerCase() as 'shadow' | 'plain' | 'watercolor';
      continue;
    }

    const tfMatch = rawLine.match(/^typeface\s+(rough|clean|mono)$/i);
    if (tfMatch && !currentPool) {
      parsed.typeface = tfMatch[1].toLowerCase() as 'rough' | 'clean' | 'mono';
      continue;
    }

    const tsMatch = rawLine.match(/^textSize\s+(small|medium|large)$/i);
    if (tsMatch && !currentPool) {
      parsed.textSize = tsMatch[1].toLowerCase() as 'small' | 'medium' | 'large';
      continue;
    }

    // Pool or Lane opening block: `Name [props] {`
    const blockMatch = rawLine.match(/^(".*?"|[^\[{]+?)(?:\s*(\[.*\]))?\s*\{$/);
    if (blockMatch) {
      const name = unquote(blockMatch[1]);
      const props = parseProps(blockMatch[2]);
      if (!currentPool) {
        const pool: BpmnPool = {
          id: `pool_${sanitizeId(name)}_${parsed.pools.length}`,
          name,
          label: props.label || name,
          color: props.color || 'blue',
          icon: props.icon,
          lanes: [],
        };
        parsed.pools.push(pool);
        poolNames.add(name);
        currentPool = pool;
      } else if (!currentLane) {
        const lane: BpmnLane = {
          id: `lane_${sanitizeId(name)}_${currentPool.lanes.length}`,
          name,
          label: props.label || name,
          poolId: currentPool.id,
          color: currentPool.color, // Inherits pool color by spec
          icon: props.icon,
          objects: [],
        };
        currentPool.lanes.push(lane);
        laneNames.add(name);
        currentLane = lane;
      } else {
        parsed.diagnostics.push({
          line: lineNum,
          message: 'BPMN supports Pool { Lane { Object } } (maximum 2 container levels).',
          severity: 'error',
        });
      }
      continue;
    }

    // Connections (outside pools/lanes): `A --> B: Label` (dashed = message) or `A > B: Label` (solid = sequence)
    const connMatch = rawLine.match(
      /^(".*?"|[^><\-]+?)\s*(-->|-->|<--|<-->|--|>|<|<>|-)\s*(".*?"|[^:\[]+?)(?:\s*:\s*([^\[]+?))?(?:\s*(\[.*\]))?$/
    );
    if (connMatch && !currentPool && !currentLane) {
      const fromName = unquote(connMatch[1]);
      const op = connMatch[2];
      const toName = unquote(connMatch[3]);
      const label = connMatch[4] ? unquote(connMatch[4]) : undefined;
      const props = parseProps(connMatch[5]);

      if (poolNames.has(fromName) || laneNames.has(fromName) || poolNames.has(toName) || laneNames.has(toName)) {
        parsed.diagnostics.push({
          line: lineNum,
          message: `Ignored BPMN connection targeting pool/lane directly: "${fromName} ${op} ${toName}".`,
          severity: 'warning',
        });
        continue;
      }

      const flowType: 'sequence' | 'message' = op.includes('--') ? 'message' : 'sequence';
      parsed.connections.push({
        id: `conn_${parsed.connections.length + 1}`,
        from: fromName,
        to: toName,
        flowType,
        label: label || props.label,
        color: props.color,
        line: lineNum,
      });
      continue;
    }

    // Flow object inside a lane (or directly inside a pool -> auto-create default lane)
    if (currentPool) {
      if (!currentLane) {
        const autoLane: BpmnLane = {
          id: `lane_default_${currentPool.lanes.length}`,
          name: `${currentPool.name} Main`,
          label: 'Main',
          poolId: currentPool.id,
          color: currentPool.color,
          objects: [],
        };
        currentPool.lanes.push(autoLane);
        currentLane = autoLane;
      }
      const objMatch = rawLine.match(/^(".*?"|[^\[]+?)(?:\s*(\[.*\]))?$/);
      if (objMatch) {
        const name = unquote(objMatch[1]);
        const props = parseProps(objMatch[2]);
        const kindRaw = (props.type || 'activity').toLowerCase();
        const kind: BpmnObjectKind =
          kindRaw === 'event' || kindRaw === 'gateway' ? kindRaw : 'activity';
        const obj: BpmnFlowObject = {
          id: `obj_${sanitizeId(name)}_${globalOrder}`,
          label: props.label || name,
          kind,
          poolId: currentPool.id,
          laneId: currentLane.id,
          color: props.color || currentLane.color,
          icon: props.icon,
          link: props.link,
          orderIndex: globalOrder++,
        };
        currentLane.objects.push(obj);
        objectByName.set(name, obj);
      }
      continue;
    }

    parsed.diagnostics.push({
      line: lineNum,
      message: `Unrecognized BPMN statement: "${rawLine}".`,
      severity: 'warning',
    });
  }

  if (currentLane || currentPool || inLegend) {
    parsed.diagnostics.push({
      line: lines.length,
      message: 'Unclosed `{` block in BPMN diagram.',
      severity: 'error',
    });
  }

  // Warn on dangling connection endpoints
  for (const c of parsed.connections) {
    if (!objectByName.has(c.from)) {
      parsed.diagnostics.push({
        line: c.line,
        message: `Connection source "${c.from}" is not defined inside any pool/lane.`,
        severity: 'warning',
      });
    }
    if (!objectByName.has(c.to)) {
      parsed.diagnostics.push({
        line: c.line,
        message: `Connection target "${c.to}" is not defined inside any pool/lane.`,
        severity: 'warning',
      });
    }
  }

  return parsed;
}

/**
 * Deterministic layout engine supporting `direction: right|down` and
 * `layout: compact|sequential` (cross-lane column alignment).
 */
export function layoutBpmnDiagram(parsed: ParsedBpmnDiagram): LayoutBpmnResult {
  const pad = 32;
  const headerW = 44;
  const laneLabelW = 110;
  const cellW = 172;
  const laneH = 116;
  const objW = 128;
  const objH = 54;
  const poolGap = 28;

  const pools: Array<BpmnPool & LayoutBpmnRect> = [];
  const lanes: Array<BpmnLane & LayoutBpmnRect> = [];
  const objects: Array<BpmnFlowObject & LayoutBpmnRect> = [];
  const rectByName = new Map<string, LayoutBpmnRect>();

  let maxCols = 1;
  for (const pool of parsed.pools) {
    for (const lane of pool.lanes) {
      maxCols = Math.max(maxCols, lane.objects.length);
    }
  }
  const totalGlobalObjects = parsed.pools.reduce(
    (sum, p) => sum + p.lanes.reduce((s2, l) => s2 + l.objects.length, 0),
    0
  );
  const cols = parsed.layout === 'sequential' ? Math.max(1, totalGlobalObjects) : Math.max(1, maxCols);

  let cursorY = pad + (parsed.title ? 32 : 0);
  let maxRight = 560;

  for (const pool of parsed.pools) {
    const laneCount = Math.max(1, pool.lanes.length);
    const poolW = headerW + laneLabelW + cols * cellW + 40;
    const poolH = laneCount * laneH;
    pools.push({ ...pool, x: pad, y: cursorY, width: poolW, height: poolH });

    let laneY = cursorY;
    for (const lane of pool.lanes) {
      lanes.push({
        ...lane,
        x: pad + headerW,
        y: laneY,
        width: poolW - headerW,
        height: laneH,
      });
      lane.objects.forEach((obj, localIdx) => {
        const colIdx = parsed.layout === 'sequential' ? obj.orderIndex : localIdx;
        const w = obj.kind === 'activity' ? objW : 56;
        const h = obj.kind === 'activity' ? objH : 56;
        const ox = pad + headerW + laneLabelW + colIdx * cellW + Math.round((cellW - w) / 2);
        const oy = laneY + Math.round((laneH - h) / 2);
        const rect = { x: ox, y: oy, width: w, height: h };
        objects.push({ ...obj, ...rect });
        rectByName.set(obj.label, rect);
        // Also index by raw sanitized key fallback
        const key = obj.id.replace(/^obj_/, '').replace(/_\d+$/, '');
        if (!rectByName.has(key)) rectByName.set(key, rect);
      });
      laneY += laneH;
    }
    maxRight = Math.max(maxRight, pad + poolW + pad);
    cursorY += poolH + poolGap;
  }

  const connections = parsed.connections
    .map((conn) => {
      const a = rectByName.get(conn.from) || rectByName.get(sanitizeId(conn.from));
      const b = rectByName.get(conn.to) || rectByName.get(sanitizeId(conn.to));
      if (!a || !b) return null;
      const ax = a.x + a.width / 2;
      const ay = a.y + a.height / 2;
      const bx = b.x + b.width / 2;
      const by = b.y + b.height / 2;
      const midX = (ax + bx) / 2;
      return {
        ...conn,
        points: [
          [ax, ay] as [number, number],
          [midX, ay] as [number, number],
          [midX, by] as [number, number],
          [bx, by] as [number, number],
        ],
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return {
    width: Math.max(560, maxRight),
    height: Math.max(240, cursorY + pad),
    pools,
    lanes,
    objects,
    connections,
  };
}

/**
 * Deterministic BPMN DSL formatter preserving pools, lanes, properties, and connections.
 */
export function formatBpmnDsl(source: string): string {
  const parsed = parseBpmnDsl(source);
  const out: string[] = [];
  if (parsed.title) out.push(`title ${parsed.title}`);
  out.push(`direction ${parsed.direction}`);
  if (parsed.layout !== 'compact') out.push(`layout ${parsed.layout}`);
  if (parsed.colorMode !== 'pastel') out.push(`colorMode ${parsed.colorMode}`);
  if (parsed.styleMode !== 'shadow') out.push(`styleMode ${parsed.styleMode}`);
  if (parsed.typeface !== 'rough') out.push(`typeface ${parsed.typeface}`);
  if (parsed.textSize !== 'small') out.push(`textSize ${parsed.textSize}`);
  out.push('');

  for (const pool of parsed.pools) {
    const pProps: string[] = [];
    if (pool.color) pProps.push(`color: ${pool.color}`);
    if (pool.icon) pProps.push(`icon: ${pool.icon}`);
    out.push(`${pool.name}${pProps.length ? ` [${pProps.join(', ')}]` : ''} {`);
    for (const lane of pool.lanes) {
      const lProps: string[] = [];
      if (lane.icon) lProps.push(`icon: ${lane.icon}`);
      out.push(`  ${lane.name}${lProps.length ? ` [${lProps.join(', ')}]` : ''} {`);
      for (const obj of lane.objects) {
        const oProps: string[] = [];
        if (obj.kind !== 'activity') oProps.push(`type: ${obj.kind}`);
        if (obj.icon) oProps.push(`icon: ${obj.icon}`);
        out.push(`    ${obj.label}${oProps.length ? ` [${oProps.join(', ')}]` : ''}`);
      }
      out.push('  }');
    }
    out.push('}');
    out.push('');
  }

  for (const conn of parsed.connections) {
    const op = conn.flowType === 'message' ? '-->' : '>';
    out.push(`${conn.from} ${op} ${conn.to}${conn.label ? `: ${conn.label}` : ''}`);
  }
  return out.join('\n').trim() + '\n';
}

function xmlEsc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Compiles parsed BPMN diagram into valid BPMN 2.0 XML + BPMNDI coordinates.
 */
export function compileBpmnToXml(parsed: ParsedBpmnDiagram): string {
  const layout = layoutBpmnDiagram(parsed);
  const processLines: string[] = [];
  const shapeLines: string[] = [];
  const edgeLines: string[] = [];

  for (const pool of layout.pools) {
    shapeLines.push(
      `      <bpmndi:BPMNShape id="${xmlEsc(pool.id)}_di" bpmnElement="${xmlEsc(pool.id)}" isHorizontal="true">`,
      `        <dc:Bounds x="${pool.x}" y="${pool.y}" width="${pool.width}" height="${pool.height}"/>`,
      `      </bpmndi:BPMNShape>`
    );
  }
  for (const obj of layout.objects) {
    const tag =
      obj.kind === 'event'
        ? 'bpmn:task'
        : obj.kind === 'gateway'
        ? 'bpmn:exclusiveGateway'
        : 'bpmn:task';
    processLines.push(`    <${tag} id="${xmlEsc(obj.id)}" name="${xmlEsc(obj.label)}"/>`);
    shapeLines.push(
      `      <bpmndi:BPMNShape id="${xmlEsc(obj.id)}_di" bpmnElement="${xmlEsc(obj.id)}">`,
      `        <dc:Bounds x="${obj.x}" y="${obj.y}" width="${obj.width}" height="${obj.height}"/>`,
      `      </bpmndi:BPMNShape>`
    );
  }
  layout.connections.forEach((conn, idx) => {
    const eid = `flow_${idx + 1}`;
    const src = layout.objects.find((o) => o.label === conn.from)?.id || conn.from;
    const tgt = layout.objects.find((o) => o.label === conn.to)?.id || conn.to;
    processLines.push(
      `    <bpmn:sequenceFlow id="${eid}" sourceRef="${xmlEsc(src)}" targetRef="${xmlEsc(tgt)}"${conn.label ? ` name="${xmlEsc(conn.label)}"` : ''}/>`
    );
    const wps = conn.points
      .map(([x, y]) => `        <di:waypoint x="${x}" y="${y}"/>`)
      .join('\n');
    edgeLines.push(
      `      <bpmndi:BPMNEdge id="${eid}_di" bpmnElement="${eid}">\n${wps}\n      </bpmndi:BPMNEdge>`
    );
  });

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Definitions_1" targetNamespace="http://calque.dev/bpmn">`,
    `  <bpmn:process id="Process_1" isExecutable="false">`,
    ...processLines,
    `  </bpmn:process>`,
    `  <bpmndi:BPMNDiagram id="BPMNDiagram_1">`,
    `    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_1">`,
    ...shapeLines,
    ...edgeLines,
    `    </bpmndi:BPMNPlane>`,
    `  </bpmndi:BPMNDiagram>`,
    `</bpmn:definitions>`,
  ].join('\n');
}

export function renderBpmnToSvg(
  parsed: ParsedBpmnDiagram,
  options: { theme?: 'light' | 'dark' } = {}
): string {
  const theme = options.theme === 'dark' ? 'dark' : 'light';
  const layout = layoutBpmnDiagram(parsed);
  const bg = theme === 'dark' ? '#0f1115' : '#ffffff';
  const ink = theme === 'dark' ? '#f8fafc' : '#0f172a';
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}" font-family="Inter, system-ui, sans-serif">`,
    `<rect x="0" y="0" width="${layout.width}" height="${layout.height}" fill="${bg}"/>`,
  ];
  if (parsed.title) {
    parts.push(`<text x="32" y="34" font-size="16" font-weight="600" fill="${ink}">${xmlEsc(parsed.title)}</text>`);
  }
  for (const p of layout.pools) {
    const c = resolveDiagramColor(p.color, theme);
    parts.push(
      `<rect x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}" rx="6" fill="${c.groupFill}" stroke="${c.stroke}" stroke-width="1.5"/>`,
      `<text x="${p.x + 22}" y="${p.y + p.height / 2}" font-size="12" font-weight="600" fill="${c.text}" text-anchor="middle" transform="rotate(-90 ${p.x + 22} ${p.y + p.height / 2})">${xmlEsc(p.label)}</text>`
    );
  }
  for (const l of layout.lanes) {
    const c = resolveDiagramColor(l.color, theme);
    parts.push(
      `<rect x="${l.x}" y="${l.y}" width="${l.width}" height="${l.height}" fill="none" stroke="${c.stroke}" stroke-width="1" stroke-dasharray="4 3"/>`,
      `<text x="${l.x + 14}" y="${l.y + l.height / 2 + 4}" font-size="11" font-weight="600" fill="${c.text}">${xmlEsc(l.label)}</text>`
    );
  }
  for (const o of layout.objects) {
    const c = resolveDiagramColor(o.color, theme);
    const cx = o.x + o.width / 2;
    const cy = o.y + o.height / 2;
    if (o.kind === 'event') {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="24" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
    } else if (o.kind === 'gateway') {
      parts.push(`<polygon points="${cx},${o.y} ${o.x + o.width},${cy} ${cx},${o.y + o.height} ${o.x},${cy}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
    } else {
      parts.push(`<rect x="${o.x}" y="${o.y}" width="${o.width}" height="${o.height}" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`);
    }
    parts.push(`<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="500" fill="${c.text}">${xmlEsc(o.label)}</text>`);
  }
  for (const conn of layout.connections) {
    const c = resolveDiagramColor(conn.color || 'gray', theme);
    const d = conn.points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
    parts.push(`<path d="${d}" fill="none" stroke="${c.stroke}" stroke-width="1.5"${conn.flowType === 'message' ? ' stroke-dasharray="5 4"' : ''}/>`);
  }
  parts.push('</svg>');
  return parts.join('\n');
}
