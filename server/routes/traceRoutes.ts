import crypto from 'node:crypto';
import type { Express, RequestHandler } from 'express';
import type { CalqueAuthScope, CalqueMcpToolDef } from '../../packages/contracts/src/index.ts';
import { getStorageAdapter } from '../../packages/storage/src/index.ts';
import { cleanSafeKey } from '../../packages/storage/src/collabStore.ts';

export interface TraceLibraryRecord {
  id: string;
  scope: 'personal' | 'team' | 'public';
  name: string;
  description: string;
  items: Array<Record<string, unknown>>;
  installsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TraceRoutesDeps {
  dataDir: string;
  requireAuth: (minScope?: CalqueAuthScope) => RequestHandler;
}

function safeStr(v: unknown, maxLen: number, fallback = ''): string {
  return typeof v === 'string' ? v.trim().slice(0, maxLen) : fallback;
}

function escapeJsxText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;');
}

/** Deterministic wireframe elements -> clean React + Tailwind JSX scaffold. */
export function convertElementsToReactWireframe(
  title: string,
  elements: Array<Record<string, unknown>>
): string {
  const shapes = elements.filter((e) => !e.isDeleted && e.type !== 'arrow' && e.type !== 'line' && e.type !== 'freedraw');
  const lines = shapes.slice(0, 40).map((el, idx) => {
    const label = escapeJsxText(safeStr(el.text || el.name, 80, `Block ${idx + 1}`));
    if (el.type === 'text') {
      return `      <p className="text-sm text-zinc-700">${label}</p>`;
    }
    return `      <div className="rounded-md border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-900">${label}</div>`;
  });
  const safeName = title.replace(/[^A-Za-z0-9]/g, '') || 'TraceWireframe';
  return [
    `export function ${safeName}() {`,
    `  return (`,
    `    <section className="mx-auto max-w-4xl space-y-3 p-6 bg-white">`,
    `      <h1 className="text-xl font-semibold text-zinc-900">${escapeJsxText(title)}</h1>`,
    ...lines,
    `    </section>`,
    `  );`,
    `}`,
  ].join('\n');
}

function safeSvgColor(raw: unknown, fallback: string): string {
  const v = safeStr(raw, 32, fallback);
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v;
  if (/^(?:transparent|none|white|black|currentColor)$/i.test(v)) return v;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(v)) return v;
  return fallback;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Deterministic Trace elements -> Calque Schema DSL for 1-click handoff into `/app/schema`. */
export function convertElementsToSchemaDsl(
  title: string,
  elements: Array<Record<string, unknown>>
): string {
  const active = elements.filter((e) => !e.isDeleted);
  const nodes = active.filter((e) => e.type !== 'arrow' && e.type !== 'line' && e.type !== 'freedraw' && e.type !== 'text');
  const arrows = active.filter((e) => e.type === 'arrow' || e.type === 'line');
  const keyById = new Map<string, string>();
  const usedKeys = new Set<string>();
  const lines = [`title ${safeStr(title, 80, 'From Trace')}`, 'direction right'];

  nodes.slice(0, 80).forEach((n, idx) => {
    const rawId = String(n.id || `node_${idx + 1}`);
    const label = safeStr(n.text || n.name, 64, `Node ${idx + 1}`).replace(/["\[\]\r\n]+/g, ' ').trim();
    const baseKey = label.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 28) || `Node_${idx + 1}`;
    let key = baseKey;
    let suffix = 2;
    while (usedKeys.has(key)) {
      key = `${baseKey.slice(0, 24)}_${suffix++}`;
    }
    usedKeys.add(key);
    keyById.set(rawId, key);

    const variant = safeStr(n.shapeVariant, 32);
    const shapeAttr =
      variant === 'cylinder' || /postgres|redis|mongo|db|database|sql/i.test(label)
        ? ', shape: cylinder'
        : n.type === 'diamond'
          ? ', shape: diamond'
          : '';
    lines.push(`${key} [label: "${label}"${shapeAttr}, color: white]`);
  });

  for (const a of arrows.slice(0, 160)) {
    const sb = a.startBinding as { elementId?: string } | undefined;
    const eb = a.endBinding as { elementId?: string } | undefined;
    const s = sb?.elementId ? keyById.get(sb.elementId) : null;
    const t = eb?.elementId ? keyById.get(eb.elementId) : null;
    if (s && t && s !== t) {
      const edgeLabel = safeStr(a.text, 40).replace(/[:\r\n]+/g, ' ').trim();
      lines.push(edgeLabel ? `${s} > ${t}: ${edgeLabel}` : `${s} > ${t}`);
    }
  }
  return lines.join('\n');
}

export function renderTraceElementsToSvg(elements: Array<Record<string, unknown>>, theme: 'light' | 'dark' = 'light'): string {
  const active = elements.filter((e) => !e.isDeleted && e.type !== 'freedraw').slice(0, 400);
  const bg = theme === 'dark' ? '#0d0e12' : '#f3f4f6';
  const cardBg = theme === 'dark' ? '#161820' : '#ffffff';
  const strokeDefault = theme === 'dark' ? '#cbd5e1' : '#141518';
  const textDefault = theme === 'dark' ? '#f2f4f8' : '#141518';

  const byId = new Map<string, { cx: number; cy: number }>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of active) {
    const x = Number.isFinite(Number(el.x)) ? Number(el.x) : 0;
    const y = Number.isFinite(Number(el.y)) ? Number(el.y) : 0;
    const w = Math.max(24, Number.isFinite(Number(el.width)) ? Math.abs(Number(el.width)) : 120);
    const h = Math.max(24, Number.isFinite(Number(el.height)) ? Math.abs(Number(el.height)) : 56);
    if (typeof el.id === 'string') byId.set(el.id, { cx: x + w / 2, cy: y + h / 2 });
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }

  if (!Number.isFinite(minX)) {
    minX = 0; minY = 0; maxX = 800; maxY = 480;
  }
  const pad = 48;
  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.max(320, Math.min(4096, Math.ceil(maxX - minX + pad * 2)));
  const vh = Math.max(240, Math.min(4096, Math.ceil(maxY - minY + pad * 2)));

  const edges: string[] = [];
  const shapes: string[] = [];

  for (const el of active) {
    const x = Math.round(Number(el.x) || 0);
    const y = Math.round(Number(el.y) || 0);
    const w = Math.max(24, Math.round(Math.abs(Number(el.width) || 120)));
    const h = Math.max(24, Math.round(Math.abs(Number(el.height) || 56)));
    const stroke = safeSvgColor(el.strokeColor, strokeDefault);
    const fill = el.backgroundColor === 'transparent' ? 'none' : safeSvgColor(el.backgroundColor, cardBg);
    const rawLabel = safeStr(el.text, 120).split('\n')[0] || '';
    const label = escapeXml(rawLabel);

    if (el.type === 'arrow' || el.type === 'line') {
      const sb = el.startBinding as { elementId?: string } | undefined;
      const eb = el.endBinding as { elementId?: string } | undefined;
      const sp = sb?.elementId ? byId.get(sb.elementId) : null;
      const ep = eb?.elementId ? byId.get(eb.elementId) : null;
      const x1 = sp ? Math.round(sp.cx) : x;
      const y1 = sp ? Math.round(sp.cy) : y;
      const x2 = ep ? Math.round(ep.cx) : x + (Number(el.width) || 80);
      const y2 = ep ? Math.round(ep.cy) : y + (Number(el.height) || 0);
      edges.push(
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.5" ${el.type === 'arrow' ? 'marker-end="url(#calque-arrow)"' : ''}/>`
      );
      continue;
    }

    if (el.type === 'text') {
      const fontSize = Math.max(12, Math.min(48, Number(el.fontSize) || 16));
      if (label) {
        shapes.push(
          `<text x="${x}" y="${y + fontSize}" font-family="Plus Jakarta Sans, sans-serif" font-size="${fontSize}" font-weight="600" fill="${textDefault}">${label}</text>`
        );
      }
      continue;
    }

    if (el.type === 'ellipse') {
      shapes.push(
        `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>` +
        (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${textDefault}">${label}</text>` : '')
      );
      continue;
    }

    if (el.type === 'diamond') {
      const pts = `${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`;
      shapes.push(
        `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>` +
        (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${textDefault}">${label}</text>` : '')
      );
      continue;
    }

    shapes.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>` +
      (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${textDefault}">${label}</text>` : '')
    );
  }

  const defs = `<defs><marker id="calque-arrow" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto"><path d="M0,0 L10,4 L0,8 Z" fill="${strokeDefault}"/></marker></defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}">${defs}<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${bg}"/>${edges.join('\n')}\n${shapes.join('\n')}</svg>`;
}

export const TRACE_EXTRA_MCP_TOOL_DEFS: CalqueMcpToolDef[] = [
  {
    name: 'sketch_list_libraries',
    description: 'List personal, team, and public reusable Trace shape/wireframe libraries.',
    inputSchema: { type: 'object', properties: { scope: { type: 'string' } } },
  },
  {
    name: 'sketch_save_library',
    description: 'Save a reusable Trace shape or wireframe library.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        scope: { type: 'string' },
        description: { type: 'string' },
        items: { type: 'array' },
      },
      required: ['name'],
    },
  },
  {
    name: 'sketch_list_versions',
    description: 'List immutable version snapshots for a Trace board.',
    inputSchema: { type: 'object', properties: { fileId: { type: 'string' } }, required: ['fileId'] },
  },
  {
    name: 'sketch_export_board',
    description: 'Render Trace elements into crisp SVG markup.',
    inputSchema: {
      type: 'object',
      properties: { elements: { type: 'array' }, theme: { type: 'string' } },
      required: ['elements'],
    },
  },
  {
    name: 'sketch_to_schema_dsl',
    description: 'Convert Trace wireframe/diagram elements into Calque Schema DSL.',
    inputSchema: {
      type: 'object',
      properties: { title: { type: 'string' }, elements: { type: 'array' } },
      required: ['elements'],
    },
  },
];

export function registerTraceRoutes(app: Express, deps: TraceRoutesDeps): void {
  const { dataDir, requireAuth } = deps;
  const storage = getStorageAdapter({ dataDir });

  // --- Reusable Shape & Wireframe Libraries ---
  app.get('/api/trace/libraries', requireAuth('read'), (req, res) => {
    const scope = safeStr(req.query.scope, 20);
    const items = storage
      .list<TraceLibraryRecord>('trace_libraries')
      .map((r) => r.value)
      .filter((lib) => (!scope ? true : lib.scope === scope));
    res.json({ ok: true, libraries: items });
  });

  app.post('/api/trace/libraries', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const name = safeStr(body.name, 120);
    if (!name) {
      res.status(400).json({ ok: false, error: 'Library name is required.' });
      return;
    }
    const rawScope = safeStr(body.scope, 20);
    const scope: TraceLibraryRecord['scope'] =
      rawScope === 'team' || rawScope === 'public' ? rawScope : 'personal';
    const now = new Date().toISOString();
    const rec: TraceLibraryRecord = {
      id: `lib_${crypto.randomBytes(6).toString('hex')}`,
      scope,
      name,
      description: safeStr(body.description, 400),
      items: Array.isArray(body.items) ? (body.items.slice(0, 200) as Array<Record<string, unknown>>) : [],
      installsCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    storage.set('trace_libraries', rec.id, rec);
    res.status(201).json({ ok: true, library: rec });
  });

  app.patch('/api/trace/libraries/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    const existing = storage.get<TraceLibraryRecord>('trace_libraries', id);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Library not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const updated: TraceLibraryRecord = {
      ...existing,
      name: body.name !== undefined ? safeStr(body.name, 120, existing.name) : existing.name,
      description: body.description !== undefined ? safeStr(body.description, 400) : existing.description,
      items: Array.isArray(body.items) ? (body.items.slice(0, 200) as Array<Record<string, unknown>>) : existing.items,
      updatedAt: new Date().toISOString(),
    };
    storage.set('trace_libraries', id, updated);
    res.json({ ok: true, library: updated });
  });

  app.delete('/api/trace/libraries/:id', requireAuth('read-write'), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ''), 64);
    if (!storage.delete('trace_libraries', id)) {
      res.status(404).json({ ok: false, error: 'Library not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Deterministic Sketch -> React/Tailwind & Schema DSL Handoffs ---
  app.post('/api/trace/ai/sketch-to-code', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const elements = Array.isArray(body.elements) ? (body.elements as Array<Record<string, unknown>>) : [];
    const title = safeStr(body.title, 80, 'TraceWireframe');
    const code = convertElementsToReactWireframe(title, elements);
    const genId = `tgen_${crypto.randomBytes(6).toString('hex')}`;
    storage.set('trace_generations', genId, {
      id: genId,
      fileId: cleanSafeKey(safeStr(body.fileId, 120, 'untitled')),
      kind: 'react',
      outputText: code,
      provider: 'deterministic',
      createdAt: new Date().toISOString(),
    });
    res.json({ ok: true, id: genId, provider: 'deterministic', code });
  });

  app.post('/api/trace/ai/sketch-to-schema', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const elements = Array.isArray(body.elements) ? (body.elements as Array<Record<string, unknown>>) : [];
    const title = safeStr(body.title, 80, 'Trace Diagram');
    const dsl = convertElementsToSchemaDsl(title, elements);
    res.json({ ok: true, provider: 'deterministic', dsl, targetRoute: '/app/schema' });
  });

  // --- Trace Generation History ---
  app.get('/api/trace/generations', requireAuth('read'), (req, res) => {
    const fileId = safeStr(req.query.fileId, 120);
    const items = storage
      .list<{ id: string; fileId: string; kind: string; outputText: string; provider: string; createdAt: string }>('trace_generations')
      .map((r) => r.value)
      .filter((g) => (!fileId ? true : g.fileId === fileId))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, 50);
    res.json({ ok: true, generations: items });
  });

  app.post('/api/trace/ai/beautify', requireAuth('read-write'), (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const raw = Array.isArray(body.elements) ? (body.elements as Array<Record<string, unknown>>) : [];
    if (raw.length > 2000) {
      res.status(400).json({ ok: false, error: `Too many elements to beautify at once (${raw.length}; max 2,000).` });
      return;
    }
    const snap = (v: unknown) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) / 8) * 8;
    const beautified = raw.map((el) => {
      const t = typeof el.type === 'string' ? el.type : '';
      // Preserve directional deltas for connectors/lines & freehand strokes
      if (t === 'arrow' || t === 'line' || t === 'freedraw') {
        return {
          ...el,
          roughness: 0,
          bowing: 0,
          strokeWidth: t === 'freedraw' ? el.strokeWidth : 1.5,
        };
      }
      if (t === 'text') {
        return {
          ...el,
          x: el.x !== undefined ? snap(el.x) : el.x,
          y: el.y !== undefined ? snap(el.y) : el.y,
        };
      }
      return {
        ...el,
        x: el.x !== undefined ? snap(el.x) : el.x,
        y: el.y !== undefined ? snap(el.y) : el.y,
        width:
          el.width !== undefined
            ? Math.sign(Number(el.width) || 1) * Math.max(24, Math.abs(snap(el.width)))
            : el.width,
        height:
          el.height !== undefined
            ? Math.sign(Number(el.height) || 1) * Math.max(24, Math.abs(snap(el.height)))
            : el.height,
        roughness: 0,
        bowing: 0,
        strokeWidth: 1.5,
        fillStyle: 'solid',
      };
    });
    res.json({ ok: true, provider: 'deterministic', elements: beautified, count: beautified.length });
  });

  // --- Deterministic Trace Export (SVG / PNG via resvg / JSON) ---
  app.post('/api/trace/export', requireAuth('read'), async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const elements = Array.isArray(body.elements) ? (body.elements as Array<Record<string, unknown>>) : [];
    const theme = body.theme === 'dark' ? 'dark' : 'light';
    const format = body.format === 'png' ? 'png' : body.format === 'json' ? 'json' : 'svg';
    const svg = renderTraceElementsToSvg(elements, theme);

    if (format === 'svg') {
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.send(svg);
      return;
    }
    if (format === 'png') {
      try {
        const resvgMod = (await import('@resvg/resvg-js')) as {
          Resvg: new (svg: string, opts?: { fitTo?: { mode: 'zoom'; value: number } }) => {
            render: () => { asPng: () => Uint8Array };
          };
        };
        const png = new resvgMod.Resvg(svg, { fitTo: { mode: 'zoom', value: 2 } }).render().asPng();
        res.setHeader('Content-Type', 'image/png');
        res.send(Buffer.from(png));
        return;
      } catch {
        res.status(501).json({ ok: false, error: 'PNG rasterizer unavailable.' });
        return;
      }
    }
    res.json({ ok: true, format: 'svg', svg, elementCount: elements.length });
  });
}
