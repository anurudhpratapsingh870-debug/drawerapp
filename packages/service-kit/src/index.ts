import express, { type Express, type RequestHandler } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import {
  CALQUE_APP_MANIFESTS,
  CALQUE_CONTRACT_VERSION,
  buildCrossAppEmbedContract,
  validateMcpJsonRpcEnvelope,
  type CalqueAppId,
  type CalqueAppItemRecord,
  type CalqueAuthScope,
  type CalqueCrossAppLinkRecord,
  type CalqueMcpToolDef,
} from '../../contracts/src/index.ts';
import {
  extractBearerToken,
  hasRequiredScope,
  resolveSessionSecret,
  signCalqueSessionToken,
  verifyCalqueSessionToken,
} from '../../auth-sync/src/index.ts';

export interface AppServiceStore {
  items: CalqueAppItemRecord[];
  links: CalqueCrossAppLinkRecord[];
  updatedAt: string;
}

export interface CalqueAppMcpTool extends CalqueMcpToolDef {
  handler: (
    args: Record<string, unknown>,
    ctx: CalqueServiceContext
  ) => Promise<{ ok: true; payload: unknown } | { ok: false; code: number; message: string }>;
}

export interface CalqueServiceContext {
  appId: CalqueAppId;
  dataDir: string;
  sessionSecret: string;
  requireAuth: (minScope?: CalqueAuthScope) => RequestHandler;
  loadStore: () => Promise<AppServiceStore>;
  saveStore: (store: AppServiceStore) => Promise<void>;
  upsertItem: (input: {
    id?: string;
    itemType?: string;
    title: string;
    summary?: string;
    status?: string;
    tags?: string[];
    data?: Record<string, unknown>;
  }) => Promise<{ item: CalqueAppItemRecord; created: boolean }>;
  createLink: (input: {
    sourceItemId: string;
    targetAppId: CalqueAppId;
    targetItemId: string;
    relation: CalqueCrossAppLinkRecord['relation'];
    label?: string;
  }) => Promise<CalqueCrossAppLinkRecord>;
}

export interface CreateCalqueAppServerOptions {
  appId: CalqueAppId;
  port?: number;
  dataDir?: string;
  defaultItemType?: string;
  extraMcpTools?: CalqueAppMcpTool[];
  staticDistDir?: string;
  /** Optional extra bearer-token verifier (e.g. Schema SHA-256 `cs_*` API tokens). */
  verifyExternalToken?: (
    rawToken: string
  ) => Promise<{ ok: true; scope: CalqueAuthScope; actor?: string } | { ok: false }>;
  /**
   * Optional domain route hook (e.g. Schema registers governance/monitors/tokens/webhooks).
   * Return additional MCP tools to expose alongside the standard app tools on `/api/mcp`.
   */
  registerCustomRoutes?: (app: Express, ctx: CalqueServiceContext) => void;
  /**
   * Optional fallback MCP tool executor for domain routes that register their own tools externally (e.g. Schema).
   */
  externalMcp?: {
    tools: CalqueMcpToolDef[];
    execute: (
      toolName: string,
      args: Record<string, unknown>
    ) => Promise<{ ok: true; payload: unknown } | { ok: false; code: number; message: string } | null>;
  };
}

const VALID_RELATIONS = new Set<CalqueCrossAppLinkRecord['relation']>([
  'embeds',
  'references',
  'depends_on',
  'documents',
  'presents',
  'tracks',
]);

function safeStr(v: unknown, maxLen: number, fallback = ''): string {
  return typeof v === 'string' ? v.trim().slice(0, maxLen) : fallback;
}

export function createCalqueAppServer(options: CreateCalqueAppServerOptions): {
  app: Express;
  port: number;
  dataDir: string;
  ctx: CalqueServiceContext;
  start: () => ReturnType<Express['listen']>;
} {
  const manifest = CALQUE_APP_MANIFESTS[options.appId];
  const envPrefix = options.appId.toUpperCase();
  const port = Number(process.env.PORT || options.port || manifest.defaultPort);
  const dataDir = path.resolve(
    options.dataDir ||
      process.env[`${envPrefix}_DATA_DIR`] ||
      process.env.DATA_DIR ||
      path.join(process.cwd(), `.velum-data-${options.appId}`)
  );
  const sessionSecret = resolveSessionSecret(process.env);
  const storePath = path.join(dataDir, `${options.appId}-store.json`);
  const defaultItemType = options.defaultItemType || 'item';
  const startedAt = Date.now();

  const loadStore = async (): Promise<AppServiceStore> => {
    try {
      const raw = await fsp.readFile(storePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AppServiceStore>;
      return {
        items: Array.isArray(parsed.items) ? parsed.items : [],
        links: Array.isArray(parsed.links) ? parsed.links : [],
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    } catch {
      return { items: [], links: [], updatedAt: new Date().toISOString() };
    }
  };

  const saveStore = async (store: AppServiceStore): Promise<void> => {
    await fsp.mkdir(dataDir, { recursive: true });
    const tmp = `${storePath}.tmp`;
    store.updatedAt = new Date().toISOString();
    await fsp.writeFile(tmp, JSON.stringify(store, null, 2), 'utf8');
    await fsp.rename(tmp, storePath);
  };

  const requireAuth = (minScope: CalqueAuthScope = 'read'): RequestHandler => {
    return async (req, res, next) => {
      const token = extractBearerToken(req.header('authorization'));
      if (token && options.verifyExternalToken && token.startsWith('cs_') && !token.startsWith('cs_jwt.')) {
        const ext = await options.verifyExternalToken(token).catch(() => ({ ok: false as const }));
        if (ext.ok) {
          if (!hasRequiredScope(ext.scope, minScope)) {
            res.status(403).json({ error: 'Insufficient token scope.' });
            return;
          }
          next();
          return;
        }
        res.status(401).json({ error: 'Invalid, expired, or revoked API token.' });
        return;
      }
      const claims = token ? verifyCalqueSessionToken(token, sessionSecret) : null;
      if (!claims) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!hasRequiredScope(claims.scope, minScope)) {
        res.status(403).json({ error: 'Insufficient token scope.' });
        return;
      }
      next();
    };
  };

  const upsertItem: CalqueServiceContext['upsertItem'] = async (input) => {
    const store = await loadStore();
    const now = new Date().toISOString();
    const cleanId = safeStr(input.id, 80);
    const idx = cleanId ? store.items.findIndex((it) => it.id === cleanId) : -1;
    let item: CalqueAppItemRecord;
    let created = false;
    if (idx >= 0) {
      const prev = store.items[idx];
      item = {
        ...prev,
        title: safeStr(input.title, 180, prev.title) || prev.title,
        itemType: safeStr(input.itemType, 40, prev.itemType) || prev.itemType,
        summary: input.summary !== undefined ? safeStr(input.summary, 1000) : prev.summary,
        status: input.status !== undefined ? safeStr(input.status, 40, prev.status) : prev.status,
        tags: Array.isArray(input.tags) ? input.tags.map((t) => safeStr(t, 40)).filter(Boolean).slice(0, 20) : prev.tags,
        data: input.data ? { ...prev.data, ...input.data } : prev.data,
        updatedAt: now,
      };
      store.items[idx] = item;
    } else {
      created = true;
      item = {
        id: cleanId || `${options.appId}_${crypto.randomBytes(6).toString('hex')}`,
        appId: options.appId,
        itemType: safeStr(input.itemType, 40, defaultItemType) || defaultItemType,
        title: safeStr(input.title, 180, 'Untitled') || 'Untitled',
        summary: safeStr(input.summary, 1000),
        status: safeStr(input.status, 40, 'active') || 'active',
        tags: Array.isArray(input.tags) ? input.tags.map((t) => safeStr(t, 40)).filter(Boolean).slice(0, 20) : [],
        data: input.data && typeof input.data === 'object' ? input.data : {},
        createdAt: now,
        updatedAt: now,
      };
      store.items = [item, ...store.items];
    }
    await saveStore(store);
    return { item, created };
  };

  const createLink: CalqueServiceContext['createLink'] = async (input) => {
    const store = await loadStore();
    const link: CalqueCrossAppLinkRecord = {
      id: `lnk_${crypto.randomBytes(6).toString('hex')}`,
      sourceAppId: options.appId,
      sourceItemId: safeStr(input.sourceItemId, 80),
      targetAppId: input.targetAppId,
      targetItemId: safeStr(input.targetItemId, 80),
      relation: VALID_RELATIONS.has(input.relation) ? input.relation : 'references',
      label: input.label ? safeStr(input.label, 120) : undefined,
      createdAt: new Date().toISOString(),
    };
    store.links = [link, ...store.links];
    await saveStore(store);
    return link;
  };

  const ctx: CalqueServiceContext = {
    appId: options.appId,
    dataDir,
    sessionSecret,
    requireAuth,
    loadStore,
    saveStore,
    upsertItem,
    createLink,
  };

  const app = express();
  app.use(
    express.json({
      limit: '5mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // Correlation ID + strict opt-in CORS
  app.use((req, res, next) => {
    const reqId = req.header('x-calque-request-id') || `req_${crypto.randomBytes(5).toString('hex')}`;
    res.setHeader('x-calque-request-id', reqId);
    res.setHeader('x-calque-service', options.appId);
    const allowedOrigin = process.env.CALQUE_ALLOWED_ORIGIN;
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-calque-request-id');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Health
  app.get('/api/health', async (_req, res) => {
    const store = await loadStore();
    res.json({
      ok: true,
      service: manifest.id,
      name: manifest.name,
      contractVersion: CALQUE_CONTRACT_VERSION,
      status: 'ok',
      storageReady: true,
      capabilities: manifest.capabilities,
      itemCount: store.items.length,
      linkCount: store.links.length,
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      timestamp: new Date().toISOString(),
    });
  });

  // SSO-compatible guest auth token minting (scoped)
  app.post('/api/auth/guest', (req, res) => {
    const requestedScope = req.body && typeof req.body === 'object' ? (req.body as { scope?: unknown }).scope : undefined;
    const scope: CalqueAuthScope =
      requestedScope === 'read' || requestedScope === 'read-write' ? requestedScope : 'read-write';
    const sub = `guest_${crypto.randomBytes(6).toString('hex')}`;
    const token = signCalqueSessionToken({ sub, scope }, sessionSecret);
    res.json({ ok: true, userId: sub, scope, token });
  });

  // Standard App Items CRUD (`/api/<appId>/items`)
  const base = manifest.restBasePath;

  app.get(`${base}/items`, requireAuth('read'), async (req, res) => {
    const store = await loadStore();
    const q = safeStr(req.query.q, 120).toLowerCase();
    const itemType = safeStr(req.query.type, 40).toLowerCase();
    const filtered = store.items.filter((it) => {
      if (itemType && it.itemType.toLowerCase() !== itemType) return false;
      if (q && !`${it.title} ${it.summary} ${it.tags.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
    res.json({ ok: true, appId: options.appId, count: filtered.length, items: filtered });
  });

  app.get(`${base}/items/:id`, requireAuth('read'), async (req, res) => {
    const id = safeStr(req.params.id, 80);
    const store = await loadStore();
    const found = store.items.find((it) => it.id === id);
    if (!found) {
      res.status(404).json({ error: `${manifest.name} item not found.` });
      return;
    }
    res.json({ ok: true, item: found });
  });

  app.post(`${base}/items`, requireAuth('read-write'), async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const title = safeStr(body.title, 180);
    if (!title) {
      res.status(400).json({ error: 'title is required.' });
      return;
    }
    const result = await upsertItem({
      id: safeStr(body.id, 80) || undefined,
      itemType: safeStr(body.itemType, 40) || undefined,
      title,
      summary: safeStr(body.summary, 1000),
      status: safeStr(body.status, 40) || undefined,
      tags: Array.isArray(body.tags) ? (body.tags as string[]) : undefined,
      data: body.data && typeof body.data === 'object' ? (body.data as Record<string, unknown>) : undefined,
    });
    res.status(result.created ? 201 : 200).json({ ok: true, ...result });
  });

  app.patch(`${base}/items/:id`, requireAuth('read-write'), async (req, res) => {
    const id = safeStr(req.params.id, 80);
    const store = await loadStore();
    const existing = store.items.find((it) => it.id === id);
    if (!existing) {
      res.status(404).json({ error: `${manifest.name} item not found.` });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const result = await upsertItem({
      id,
      title: body.title !== undefined ? safeStr(body.title, 180) : existing.title,
      itemType: body.itemType !== undefined ? safeStr(body.itemType, 40) : existing.itemType,
      summary: body.summary !== undefined ? safeStr(body.summary, 1000) : existing.summary,
      status: body.status !== undefined ? safeStr(body.status, 40) : existing.status,
      tags: Array.isArray(body.tags) ? (body.tags as string[]) : existing.tags,
      data: body.data && typeof body.data === 'object' ? (body.data as Record<string, unknown>) : undefined,
    });
    res.json({ ok: true, item: result.item });
  });

  app.delete(`${base}/items/:id`, requireAuth('read-write'), async (req, res) => {
    const id = safeStr(req.params.id, 80);
    const store = await loadStore();
    const next = store.items.filter((it) => it.id !== id);
    if (next.length === store.items.length) {
      res.status(404).json({ error: `${manifest.name} item not found.` });
      return;
    }
    store.items = next;
    store.links = store.links.filter((l) => l.sourceItemId !== id);
    await saveStore(store);
    res.json({ ok: true });
  });

  // Cross-app links & embed contract endpoints
  app.get(`${base}/links`, requireAuth('read'), async (req, res) => {
    const store = await loadStore();
    const itemId = safeStr(req.query.itemId, 80);
    const links = itemId ? store.links.filter((l) => l.sourceItemId === itemId) : store.links;
    res.json({ ok: true, count: links.length, links });
  });

  app.post(`${base}/links`, requireAuth('read-write'), async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const sourceItemId = safeStr(body.sourceItemId, 80);
    const targetAppId = safeStr(body.targetAppId, 32) as CalqueAppId;
    const targetItemId = safeStr(body.targetItemId, 80);
    if (!sourceItemId || !targetItemId || !(targetAppId in CALQUE_APP_MANIFESTS)) {
      res.status(400).json({ error: 'sourceItemId, valid targetAppId, and targetItemId are required.' });
      return;
    }
    const relation = safeStr(body.relation, 32, 'references') as CalqueCrossAppLinkRecord['relation'];
    const link = await createLink({
      sourceItemId,
      targetAppId,
      targetItemId,
      relation,
      label: safeStr(body.label, 120) || undefined,
    });
    res.status(201).json({ ok: true, link });
  });

  app.delete(`${base}/links/:id`, requireAuth('read-write'), async (req, res) => {
    const id = safeStr(req.params.id, 80);
    const store = await loadStore();
    const next = store.links.filter((l) => l.id !== id);
    if (next.length === store.links.length) {
      res.status(404).json({ error: 'Link not found.' });
      return;
    }
    store.links = next;
    await saveStore(store);
    res.json({ ok: true });
  });

  app.get(`${base}/embed/:id`, requireAuth('read'), async (req, res) => {
    const id = safeStr(req.params.id, 80);
    const targetAppId = (safeStr(req.query.target, 32) || 'hq') as CalqueAppId;
    if (!(targetAppId in CALQUE_APP_MANIFESTS)) {
      res.status(400).json({ error: 'Invalid target appId.' });
      return;
    }
    const store = await loadStore();
    const found = store.items.find((it) => it.id === id);
    const contract = buildCrossAppEmbedContract(
      { appId: options.appId, entityType: 'file', entityId: id, title: found?.title },
      targetAppId,
      {
        baseOrigin: safeStr(req.query.origin, 200) || undefined,
        mode: req.query.mode === 'interactive' ? 'interactive' : 'view',
      }
    );
    res.json({ ok: true, embed: contract });
  });

  // Allow domain-specific routes (e.g., Schema registers governance/monitors/tokens/webhooks)
  if (options.registerCustomRoutes) {
    options.registerCustomRoutes(app, ctx);
  }

  // Standard MCP tools present on EVERY standalone Calque app
  const standardTools: CalqueAppMcpTool[] = [
    {
      name: `${options.appId}_list_items`,
      description: `List items stored in ${manifest.name}.`,
      inputSchema: { type: 'object', properties: { q: { type: 'string' }, type: { type: 'string' } } },
      handler: async (args) => {
        const store = await loadStore();
        const q = safeStr(args.q, 120).toLowerCase();
        const t = safeStr(args.type, 40).toLowerCase();
        const items = store.items.filter((it) => {
          if (t && it.itemType.toLowerCase() !== t) return false;
          if (q && !`${it.title} ${it.summary} ${it.tags.join(' ')}`.toLowerCase().includes(q)) return false;
          return true;
        });
        return { ok: true, payload: { appId: options.appId, count: items.length, items } };
      },
    },
    {
      name: `${options.appId}_get_item`,
      description: `Fetch a single ${manifest.name} item by id.`,
      inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      handler: async (args) => {
        const id = safeStr(args.id, 80);
        if (!id) return { ok: false, code: -32602, message: 'id is required.' };
        const store = await loadStore();
        const found = store.items.find((it) => it.id === id);
        if (!found) return { ok: false, code: -32004, message: `Item not found: ${id}` };
        return { ok: true, payload: found };
      },
    },
    {
      name: `${options.appId}_upsert_item`,
      description: `Create or update an item inside ${manifest.name}.`,
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          itemType: { type: 'string' },
          summary: { type: 'string' },
          status: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          data: { type: 'object' },
        },
        required: ['title'],
      },
      handler: async (args) => {
        const title = safeStr(args.title, 180);
        if (!title) return { ok: false, code: -32602, message: 'title is required.' };
        const result = await upsertItem({
          id: safeStr(args.id, 80) || undefined,
          title,
          itemType: safeStr(args.itemType, 40) || undefined,
          summary: safeStr(args.summary, 1000),
          status: safeStr(args.status, 40) || undefined,
          tags: Array.isArray(args.tags) ? (args.tags as string[]) : undefined,
          data: args.data && typeof args.data === 'object' ? (args.data as Record<string, unknown>) : undefined,
        });
        return { ok: true, payload: result };
      },
    },
    {
      name: `${options.appId}_delete_item`,
      description: `Delete an item from ${manifest.name}.`,
      inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      handler: async (args) => {
        const id = safeStr(args.id, 80);
        if (!id) return { ok: false, code: -32602, message: 'id is required.' };
        const store = await loadStore();
        const next = store.items.filter((it) => it.id !== id);
        if (next.length === store.items.length) return { ok: false, code: -32004, message: `Item not found: ${id}` };
        store.items = next;
        store.links = store.links.filter((l) => l.sourceItemId !== id);
        await saveStore(store);
        return { ok: true, payload: { deleted: true, id } };
      },
    },
    {
      name: `${options.appId}_link_cross_app`,
      description: `Create a typed cross-app link from a ${manifest.name} item to an item in another Calque app.`,
      inputSchema: {
        type: 'object',
        properties: {
          sourceItemId: { type: 'string' },
          targetAppId: { type: 'string' },
          targetItemId: { type: 'string' },
          relation: { type: 'string' },
          label: { type: 'string' },
        },
        required: ['sourceItemId', 'targetAppId', 'targetItemId'],
      },
      handler: async (args) => {
        const sourceItemId = safeStr(args.sourceItemId, 80);
        const targetAppId = safeStr(args.targetAppId, 32) as CalqueAppId;
        const targetItemId = safeStr(args.targetItemId, 80);
        if (!sourceItemId || !targetItemId || !(targetAppId in CALQUE_APP_MANIFESTS)) {
          return { ok: false, code: -32602, message: 'sourceItemId, valid targetAppId, and targetItemId are required.' };
        }
        const link = await createLink({
          sourceItemId,
          targetAppId,
          targetItemId,
          relation: safeStr(args.relation, 32, 'references') as CalqueCrossAppLinkRecord['relation'],
          label: safeStr(args.label, 120) || undefined,
        });
        return { ok: true, payload: link };
      },
    },
    {
      name: `${options.appId}_list_links`,
      description: `List outgoing cross-app links from ${manifest.name}.`,
      inputSchema: { type: 'object', properties: { itemId: { type: 'string' } } },
      handler: async (args) => {
        const store = await loadStore();
        const itemId = safeStr(args.itemId, 80);
        const links = itemId ? store.links.filter((l) => l.sourceItemId === itemId) : store.links;
        return { ok: true, payload: { count: links.length, links } };
      },
    },
    {
      name: `${options.appId}_get_embed_contract`,
      description: `Return the versioned cross-app embed contract for a ${manifest.name} item.`,
      inputSchema: {
        type: 'object',
        properties: { id: { type: 'string' }, targetAppId: { type: 'string' }, mode: { type: 'string' } },
        required: ['id'],
      },
      handler: async (args) => {
        const id = safeStr(args.id, 80);
        const targetAppId = (safeStr(args.targetAppId, 32) || 'hq') as CalqueAppId;
        if (!id || !(targetAppId in CALQUE_APP_MANIFESTS)) {
          return { ok: false, code: -32602, message: 'id and valid targetAppId are required.' };
        }
        const store = await loadStore();
        const found = store.items.find((it) => it.id === id);
        return {
          ok: true,
          payload: buildCrossAppEmbedContract(
            { appId: options.appId, entityType: 'file', entityId: id, title: found?.title },
            targetAppId,
            { mode: args.mode === 'interactive' ? 'interactive' : 'view' }
          ),
        };
      },
    },
  ];

  const allLocalTools = [...standardTools, ...(options.extraMcpTools || [])];
  const toolMap = new Map(allLocalTools.map((t) => [t.name, t]));
  const allToolDefs: CalqueMcpToolDef[] = [
    ...(options.externalMcp?.tools || []),
    ...allLocalTools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
  ];

  // If externalMcp already exposes `/api/mcp` (Schema), do NOT double-register; otherwise register standard `/api/mcp`
  if (!options.externalMcp) {
    app.get('/api/mcp', (_req, res) => {
      res.json({
        ok: true,
        name: `calque-${options.appId}-mcp`,
        appId: options.appId,
        version: CALQUE_CONTRACT_VERSION,
        transport: 'http',
        protocolVersion: '2024-11-05',
        tools: allToolDefs,
      });
    });

    app.post('/api/mcp', requireAuth('read'), async (req, res) => {
      const envCheck = validateMcpJsonRpcEnvelope(req.body);
      const rawId = req.body && typeof req.body === 'object' ? (req.body as { id?: unknown }).id ?? null : null;
      if (!envCheck.ok) {
        res.status(400).json({ jsonrpc: '2.0', id: rawId, error: { code: -32600, message: envCheck.error } });
        return;
      }
      const { id, method, params } = envCheck.request;

      if (method === 'initialize') {
        res.json({
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: `calque-${options.appId}-mcp`, version: CALQUE_CONTRACT_VERSION },
          },
        });
        return;
      }
      if (method === 'tools/list') {
        res.json({ jsonrpc: '2.0', id, result: { tools: allToolDefs } });
        return;
      }
      if (method === 'tools/call') {
        const toolName = safeStr(params?.name, 80);
        const args = (params?.arguments && typeof params.arguments === 'object'
          ? params.arguments
          : {}) as Record<string, unknown>;
        const tool = toolMap.get(toolName);
        if (!tool) {
          res.json({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unsupported MCP tool: ${toolName || 'unknown'}` } });
          return;
        }
        try {
          const outcome = await tool.handler(args, ctx);
          if (!outcome.ok) {
            res.json({ jsonrpc: '2.0', id, error: { code: outcome.code, message: outcome.message } });
            return;
          }
          res.json({
            jsonrpc: '2.0',
            id,
            result: { content: [{ type: 'text', text: JSON.stringify(outcome.payload, null, 2) }] },
          });
        } catch (err) {
          res.json({
            jsonrpc: '2.0',
            id,
            error: { code: -32603, message: err instanceof Error ? err.message : 'Internal MCP error.' },
          });
        }
        return;
      }
      res.status(400).json({ jsonrpc: '2.0', id, error: { code: -32600, message: `Unsupported MCP method: ${method}` } });
    });
  }

  // Optional SPA dist fallback
  if (options.staticDistDir && fs.existsSync(path.join(options.staticDistDir, 'index.html'))) {
    app.use(express.static(options.staticDistDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(options.staticDistDir!, 'index.html'));
    });
  }

  const host = process.env.HOST?.trim() || '127.0.0.1';
  const start = () =>
    app.listen(port, host, () => {
      console.log(
        `${manifest.name} standalone service v${CALQUE_CONTRACT_VERSION} running on http://${host === '0.0.0.0' ? 'localhost' : host}:${port} (data: ${dataDir})`
      );
    });

  return { app, port, dataDir, ctx, start };
}
