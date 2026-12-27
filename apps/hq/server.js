// apps/hq/server.ts
import path2 from "path";

// packages/contracts/src/index.ts
var CALQUE_CONTRACT_VERSION = "1.0.0";
var CALQUE_APP_MANIFESTS = {
  hq: {
    id: "hq",
    name: "Calque HQ",
    tagline: "Unified workspace hub, SSO, catalog, and cross-app search.",
    basePath: "/app/home",
    defaultPort: 3100,
    restBasePath: "/api/hq",
    mcpEndpoint: "/api/mcp",
    capabilities: ["documents", "planning", "mcp"],
    standalonePackage: "apps/hq",
    extractionStage: "standalone"
  },
  schema: {
    id: "schema",
    name: "Calque Schema",
    tagline: "Diagram-as-code, technical RFC docs, governance CMDB, and PR monitors.",
    basePath: "/app/schema",
    defaultPort: 3101,
    restBasePath: "/api/schema",
    mcpEndpoint: "/api/mcp",
    capabilities: ["canvas", "documents", "dsl", "governance", "mcp"],
    standalonePackage: "apps/schema",
    extractionStage: "standalone"
  },
  deck: {
    id: "deck",
    name: "Calque Deck",
    tagline: "Interactive presentations with live embedded architecture diagrams.",
    basePath: "/app/deck",
    defaultPort: 3102,
    restBasePath: "/api/deck",
    mcpEndpoint: "/api/mcp",
    capabilities: ["presentations", "mcp"],
    standalonePackage: "apps/deck",
    extractionStage: "standalone"
  },
  frame: {
    id: "frame",
    name: "Calque Frame",
    tagline: "UI wireframing and interactive product prototyping studio.",
    basePath: "/app/frame",
    defaultPort: 3103,
    restBasePath: "/api/frame",
    mcpEndpoint: "/api/mcp",
    capabilities: ["wireframes", "mcp"],
    standalonePackage: "apps/frame",
    extractionStage: "standalone"
  },
  flow: {
    id: "flow",
    name: "Calque Flow",
    tagline: "Process maps, SOPs, and operational automation flows.",
    basePath: "/app/flow",
    defaultPort: 3104,
    restBasePath: "/api/flow",
    mcpEndpoint: "/api/mcp",
    capabilities: ["workflows", "mcp"],
    standalonePackage: "apps/flow",
    extractionStage: "standalone"
  },
  plan: {
    id: "plan",
    name: "Calque Plan",
    tagline: "Roadmaps, tasks, specs, and cross-app delivery boards.",
    basePath: "/app/plan",
    defaultPort: 3105,
    restBasePath: "/api/plan",
    mcpEndpoint: "/api/mcp",
    capabilities: ["planning", "documents", "mcp"],
    standalonePackage: "apps/plan",
    extractionStage: "standalone"
  },
  atlas: {
    id: "atlas",
    name: "Calque Atlas",
    tagline: "Connected knowledge base and engineering wiki.",
    basePath: "/app/atlas",
    defaultPort: 3106,
    restBasePath: "/api/atlas",
    mcpEndpoint: "/api/mcp",
    capabilities: ["knowledge", "documents", "mcp"],
    standalonePackage: "apps/atlas",
    extractionStage: "standalone"
  },
  sketch: {
    id: "sketch",
    name: "Calque Sketch",
    tagline: "Freehand drawing and visual ideation canvas.",
    basePath: "/app/sketch",
    defaultPort: 3107,
    restBasePath: "/api/sketch",
    mcpEndpoint: "/api/mcp",
    capabilities: ["canvas", "whiteboard", "mcp"],
    standalonePackage: "apps/sketch",
    extractionStage: "standalone"
  },
  workshop: {
    id: "workshop",
    name: "Calque Workshop",
    tagline: "Collaborative workshops, retros, and live facilitation boards.",
    basePath: "/app/workshop",
    defaultPort: 3108,
    restBasePath: "/api/workshop",
    mcpEndpoint: "/api/mcp",
    capabilities: ["canvas", "whiteboard", "mcp"],
    standalonePackage: "apps/workshop",
    extractionStage: "standalone"
  }
};
var CALQUE_REST_ROUTES = {
  health: "/api/health",
  guestAuth: "/api/auth/guest",
  mcp: "/api/mcp",
  githubWebhook: "/api/webhooks/github",
  suiteApps: "/api/suite/apps",
  appItems: (appId) => `/api/${appId}/items`,
  appItemById: (appId, id) => `/api/${appId}/items/${encodeURIComponent(id)}`,
  appLinks: (appId) => `/api/${appId}/links`,
  appLinkById: (appId, id) => `/api/${appId}/links/${encodeURIComponent(id)}`,
  appEmbed: (appId, id) => `/api/${appId}/embed/${encodeURIComponent(id)}`,
  schema: {
    monitors: "/api/schema/monitors",
    monitorById: (id) => `/api/schema/monitors/${encodeURIComponent(id)}`,
    tokens: "/api/schema/tokens",
    tokenById: (id) => `/api/schema/tokens/${encodeURIComponent(id)}`,
    governance: "/api/schema/governance",
    importModels: "/api/schema/models/import",
    importPreview: "/api/schema/import/preview"
  }
};
function buildCrossAppUrl(appId, entityId, options) {
  const manifest = CALQUE_APP_MANIFESTS[appId];
  const origin = options?.baseOrigin ? options.baseOrigin.replace(/\/+$/, "") : "";
  if (!entityId) return `${origin}${manifest.basePath}`;
  if (appId === "schema") {
    const modeSuffix = options?.editorMode === "document" ? "/document" : options?.editorMode === "canvas" ? "/canvas" : "";
    return `${origin}/app/schema/files/${encodeURIComponent(entityId)}${modeSuffix}`;
  }
  return `${origin}${manifest.basePath}?scene=${encodeURIComponent(entityId)}`;
}
function buildCrossAppEmbedContract(source, targetAppId, options) {
  const origin = options?.baseOrigin ? options.baseOrigin.replace(/\/+$/, "") : "";
  const openUrl = buildCrossAppUrl(source.appId, source.entityId, { baseOrigin: origin });
  const embedUrl = `${origin}/embed/${encodeURIComponent(source.entityId)}?source=${encodeURIComponent(source.appId)}&target=${encodeURIComponent(targetAppId)}`;
  return {
    contractVersion: CALQUE_CONTRACT_VERSION,
    source: { ...source, contractVersion: CALQUE_CONTRACT_VERSION },
    targetAppId,
    embedUrl,
    openUrl,
    mode: options?.mode ?? "view"
  };
}
function validateMcpJsonRpcEnvelope(input) {
  if (!input || typeof input !== "object") return { ok: false, error: "Payload must be an object." };
  const obj = input;
  if (obj.jsonrpc !== "2.0") return { ok: false, error: 'jsonrpc must equal "2.0".' };
  if (typeof obj.method !== "string" || !obj.method.trim()) return { ok: false, error: "method is required." };
  if (obj.id !== void 0 && obj.id !== null && typeof obj.id !== "string" && typeof obj.id !== "number") {
    return { ok: false, error: "id must be a string, number, or null." };
  }
  return {
    ok: true,
    request: {
      jsonrpc: "2.0",
      id: obj.id ?? null,
      method: obj.method.trim(),
      params: obj.params && typeof obj.params === "object" ? obj.params : void 0
    }
  };
}

// packages/service-kit/src/index.ts
import express from "express";
import crypto2 from "crypto";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";

// packages/auth-sync/src/index.ts
import crypto from "crypto";
var TOKEN_PREFIX = "cs_jwt";
var CALQUE_SCOPE_RANK = {
  read: 1,
  "read-write": 2,
  admin: 3
};
function signCalqueSessionToken(input, secret) {
  const claims = {
    sub: input.sub,
    scope: input.scope ?? "read-write",
    iss: "calque-suite",
    exp: Date.now() + (input.ttlMs ?? 24 * 60 * 60 * 1e3)
  };
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${TOKEN_PREFIX}.${body}.${sig}`;
}
function verifyCalqueSessionToken(token, secret) {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) return null;
  const expected = crypto.createHmac("sha256", secret).update(parts[1]).digest("base64url");
  const a = Buffer.from(parts[2]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (parsed.iss !== "calque-suite") return null;
    if (typeof parsed.sub !== "string" || !parsed.sub.trim()) return null;
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    if (parsed.scope !== "read" && parsed.scope !== "read-write" && parsed.scope !== "admin") return null;
    return parsed;
  } catch {
    return null;
  }
}
function extractBearerToken(authorizationHeader) {
  if (!authorizationHeader) return "";
  return authorizationHeader.startsWith("Bearer ") ? authorizationHeader.slice(7).trim() : "";
}
function hasRequiredScope(actual, required) {
  return CALQUE_SCOPE_RANK[actual] >= CALQUE_SCOPE_RANK[required];
}
function resolveSessionSecret(env = process.env) {
  return env.CALQUE_SESSION_SECRET || env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
}

// packages/service-kit/src/index.ts
var VALID_RELATIONS = /* @__PURE__ */ new Set([
  "embeds",
  "references",
  "depends_on",
  "documents",
  "presents",
  "tracks"
]);
function safeStr(v, maxLen, fallback = "") {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : fallback;
}
function createCalqueAppServer(options) {
  const manifest = CALQUE_APP_MANIFESTS[options.appId];
  const envPrefix = options.appId.toUpperCase();
  const port = Number(process.env.PORT || options.port || manifest.defaultPort);
  const dataDir = path.resolve(
    options.dataDir || process.env[`${envPrefix}_DATA_DIR`] || process.env.DATA_DIR || path.join(process.cwd(), `.velum-data-${options.appId}`)
  );
  const sessionSecret = resolveSessionSecret(process.env);
  const storePath = path.join(dataDir, `${options.appId}-store.json`);
  const defaultItemType = options.defaultItemType || "item";
  const startedAt = Date.now();
  const loadStore = async () => {
    try {
      const raw = await fsp.readFile(storePath, "utf8");
      const parsed = JSON.parse(raw);
      return {
        items: Array.isArray(parsed.items) ? parsed.items : [],
        links: Array.isArray(parsed.links) ? parsed.links : [],
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : (/* @__PURE__ */ new Date()).toISOString()
      };
    } catch {
      return { items: [], links: [], updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    }
  };
  const saveStore = async (store) => {
    await fsp.mkdir(dataDir, { recursive: true });
    const tmp = `${storePath}.tmp`;
    store.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    await fsp.writeFile(tmp, JSON.stringify(store, null, 2), "utf8");
    await fsp.rename(tmp, storePath);
  };
  const requireAuth = (minScope = "read") => {
    return async (req, res, next) => {
      const token = extractBearerToken(req.header("authorization"));
      if (token && options.verifyExternalToken && token.startsWith("cs_") && !token.startsWith("cs_jwt.")) {
        const ext = await options.verifyExternalToken(token).catch(() => ({ ok: false }));
        if (ext.ok) {
          if (!hasRequiredScope(ext.scope, minScope)) {
            res.status(403).json({ error: "Insufficient token scope." });
            return;
          }
          next();
          return;
        }
        res.status(401).json({ error: "Invalid, expired, or revoked API token." });
        return;
      }
      const claims = token ? verifyCalqueSessionToken(token, sessionSecret) : null;
      if (!claims) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      if (!hasRequiredScope(claims.scope, minScope)) {
        res.status(403).json({ error: "Insufficient token scope." });
        return;
      }
      next();
    };
  };
  const upsertItem = async (input) => {
    const store = await loadStore();
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const cleanId = safeStr(input.id, 80);
    const idx = cleanId ? store.items.findIndex((it) => it.id === cleanId) : -1;
    let item;
    let created = false;
    if (idx >= 0) {
      const prev = store.items[idx];
      item = {
        ...prev,
        title: safeStr(input.title, 180, prev.title) || prev.title,
        itemType: safeStr(input.itemType, 40, prev.itemType) || prev.itemType,
        summary: input.summary !== void 0 ? safeStr(input.summary, 1e3) : prev.summary,
        status: input.status !== void 0 ? safeStr(input.status, 40, prev.status) : prev.status,
        tags: Array.isArray(input.tags) ? input.tags.map((t) => safeStr(t, 40)).filter(Boolean).slice(0, 20) : prev.tags,
        data: input.data ? { ...prev.data, ...input.data } : prev.data,
        updatedAt: now
      };
      store.items[idx] = item;
    } else {
      created = true;
      item = {
        id: cleanId || `${options.appId}_${crypto2.randomBytes(6).toString("hex")}`,
        appId: options.appId,
        itemType: safeStr(input.itemType, 40, defaultItemType) || defaultItemType,
        title: safeStr(input.title, 180, "Untitled") || "Untitled",
        summary: safeStr(input.summary, 1e3),
        status: safeStr(input.status, 40, "active") || "active",
        tags: Array.isArray(input.tags) ? input.tags.map((t) => safeStr(t, 40)).filter(Boolean).slice(0, 20) : [],
        data: input.data && typeof input.data === "object" ? input.data : {},
        createdAt: now,
        updatedAt: now
      };
      store.items = [item, ...store.items];
    }
    await saveStore(store);
    return { item, created };
  };
  const createLink = async (input) => {
    const store = await loadStore();
    const link = {
      id: `lnk_${crypto2.randomBytes(6).toString("hex")}`,
      sourceAppId: options.appId,
      sourceItemId: safeStr(input.sourceItemId, 80),
      targetAppId: input.targetAppId,
      targetItemId: safeStr(input.targetItemId, 80),
      relation: VALID_RELATIONS.has(input.relation) ? input.relation : "references",
      label: input.label ? safeStr(input.label, 120) : void 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.links = [link, ...store.links];
    await saveStore(store);
    return link;
  };
  const ctx = {
    appId: options.appId,
    dataDir,
    sessionSecret,
    requireAuth,
    loadStore,
    saveStore,
    upsertItem,
    createLink
  };
  const app = express();
  app.use(
    express.json({
      limit: "5mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf.toString("utf8");
      }
    })
  );
  app.use((req, res, next) => {
    const reqId = req.header("x-calque-request-id") || `req_${crypto2.randomBytes(5).toString("hex")}`;
    res.setHeader("x-calque-request-id", reqId);
    res.setHeader("x-calque-service", options.appId);
    const allowedOrigin = process.env.CALQUE_ALLOWED_ORIGIN;
    if (allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-calque-request-id");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });
  app.get("/api/health", async (_req, res) => {
    const store = await loadStore();
    res.json({
      ok: true,
      service: manifest.id,
      name: manifest.name,
      contractVersion: CALQUE_CONTRACT_VERSION,
      status: "ok",
      storageReady: true,
      capabilities: manifest.capabilities,
      itemCount: store.items.length,
      linkCount: store.links.length,
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1e3),
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.post("/api/auth/guest", (req, res) => {
    const requestedScope = req.body && typeof req.body === "object" ? req.body.scope : void 0;
    const scope = requestedScope === "read" || requestedScope === "read-write" ? requestedScope : "read-write";
    const sub = `guest_${crypto2.randomBytes(6).toString("hex")}`;
    const token = signCalqueSessionToken({ sub, scope }, sessionSecret);
    res.json({ ok: true, userId: sub, scope, token });
  });
  const base = manifest.restBasePath;
  app.get(`${base}/items`, requireAuth("read"), async (req, res) => {
    const store = await loadStore();
    const q = safeStr(req.query.q, 120).toLowerCase();
    const itemType = safeStr(req.query.type, 40).toLowerCase();
    const filtered = store.items.filter((it) => {
      if (itemType && it.itemType.toLowerCase() !== itemType) return false;
      if (q && !`${it.title} ${it.summary} ${it.tags.join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
    res.json({ ok: true, appId: options.appId, count: filtered.length, items: filtered });
  });
  app.get(`${base}/items/:id`, requireAuth("read"), async (req, res) => {
    const id = safeStr(req.params.id, 80);
    const store = await loadStore();
    const found = store.items.find((it) => it.id === id);
    if (!found) {
      res.status(404).json({ error: `${manifest.name} item not found.` });
      return;
    }
    res.json({ ok: true, item: found });
  });
  app.post(`${base}/items`, requireAuth("read-write"), async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const title = safeStr(body.title, 180);
    if (!title) {
      res.status(400).json({ error: "title is required." });
      return;
    }
    const result = await upsertItem({
      id: safeStr(body.id, 80) || void 0,
      itemType: safeStr(body.itemType, 40) || void 0,
      title,
      summary: safeStr(body.summary, 1e3),
      status: safeStr(body.status, 40) || void 0,
      tags: Array.isArray(body.tags) ? body.tags : void 0,
      data: body.data && typeof body.data === "object" ? body.data : void 0
    });
    res.status(result.created ? 201 : 200).json({ ok: true, ...result });
  });
  app.patch(`${base}/items/:id`, requireAuth("read-write"), async (req, res) => {
    const id = safeStr(req.params.id, 80);
    const store = await loadStore();
    const existing = store.items.find((it) => it.id === id);
    if (!existing) {
      res.status(404).json({ error: `${manifest.name} item not found.` });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const result = await upsertItem({
      id,
      title: body.title !== void 0 ? safeStr(body.title, 180) : existing.title,
      itemType: body.itemType !== void 0 ? safeStr(body.itemType, 40) : existing.itemType,
      summary: body.summary !== void 0 ? safeStr(body.summary, 1e3) : existing.summary,
      status: body.status !== void 0 ? safeStr(body.status, 40) : existing.status,
      tags: Array.isArray(body.tags) ? body.tags : existing.tags,
      data: body.data && typeof body.data === "object" ? body.data : void 0
    });
    res.json({ ok: true, item: result.item });
  });
  app.delete(`${base}/items/:id`, requireAuth("read-write"), async (req, res) => {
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
  app.get(`${base}/links`, requireAuth("read"), async (req, res) => {
    const store = await loadStore();
    const itemId = safeStr(req.query.itemId, 80);
    const links = itemId ? store.links.filter((l) => l.sourceItemId === itemId) : store.links;
    res.json({ ok: true, count: links.length, links });
  });
  app.post(`${base}/links`, requireAuth("read-write"), async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const sourceItemId = safeStr(body.sourceItemId, 80);
    const targetAppId = safeStr(body.targetAppId, 32);
    const targetItemId = safeStr(body.targetItemId, 80);
    if (!sourceItemId || !targetItemId || !(targetAppId in CALQUE_APP_MANIFESTS)) {
      res.status(400).json({ error: "sourceItemId, valid targetAppId, and targetItemId are required." });
      return;
    }
    const relation = safeStr(body.relation, 32, "references");
    const link = await createLink({
      sourceItemId,
      targetAppId,
      targetItemId,
      relation,
      label: safeStr(body.label, 120) || void 0
    });
    res.status(201).json({ ok: true, link });
  });
  app.delete(`${base}/links/:id`, requireAuth("read-write"), async (req, res) => {
    const id = safeStr(req.params.id, 80);
    const store = await loadStore();
    const next = store.links.filter((l) => l.id !== id);
    if (next.length === store.links.length) {
      res.status(404).json({ error: "Link not found." });
      return;
    }
    store.links = next;
    await saveStore(store);
    res.json({ ok: true });
  });
  app.get(`${base}/embed/:id`, requireAuth("read"), async (req, res) => {
    const id = safeStr(req.params.id, 80);
    const targetAppId = safeStr(req.query.target, 32) || "hq";
    if (!(targetAppId in CALQUE_APP_MANIFESTS)) {
      res.status(400).json({ error: "Invalid target appId." });
      return;
    }
    const store = await loadStore();
    const found = store.items.find((it) => it.id === id);
    const contract = buildCrossAppEmbedContract(
      { appId: options.appId, entityType: "file", entityId: id, title: found?.title },
      targetAppId,
      {
        baseOrigin: safeStr(req.query.origin, 200) || void 0,
        mode: req.query.mode === "interactive" ? "interactive" : "view"
      }
    );
    res.json({ ok: true, embed: contract });
  });
  if (options.registerCustomRoutes) {
    options.registerCustomRoutes(app, ctx);
  }
  const standardTools = [
    {
      name: `${options.appId}_list_items`,
      description: `List items stored in ${manifest.name}.`,
      inputSchema: { type: "object", properties: { q: { type: "string" }, type: { type: "string" } } },
      handler: async (args) => {
        const store = await loadStore();
        const q = safeStr(args.q, 120).toLowerCase();
        const t = safeStr(args.type, 40).toLowerCase();
        const items = store.items.filter((it) => {
          if (t && it.itemType.toLowerCase() !== t) return false;
          if (q && !`${it.title} ${it.summary} ${it.tags.join(" ")}`.toLowerCase().includes(q)) return false;
          return true;
        });
        return { ok: true, payload: { appId: options.appId, count: items.length, items } };
      }
    },
    {
      name: `${options.appId}_get_item`,
      description: `Fetch a single ${manifest.name} item by id.`,
      inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
      handler: async (args) => {
        const id = safeStr(args.id, 80);
        if (!id) return { ok: false, code: -32602, message: "id is required." };
        const store = await loadStore();
        const found = store.items.find((it) => it.id === id);
        if (!found) return { ok: false, code: -32004, message: `Item not found: ${id}` };
        return { ok: true, payload: found };
      }
    },
    {
      name: `${options.appId}_upsert_item`,
      description: `Create or update an item inside ${manifest.name}.`,
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          itemType: { type: "string" },
          summary: { type: "string" },
          status: { type: "string" },
          tags: { type: "array", items: { type: "string" } },
          data: { type: "object" }
        },
        required: ["title"]
      },
      handler: async (args) => {
        const title = safeStr(args.title, 180);
        if (!title) return { ok: false, code: -32602, message: "title is required." };
        const result = await upsertItem({
          id: safeStr(args.id, 80) || void 0,
          title,
          itemType: safeStr(args.itemType, 40) || void 0,
          summary: safeStr(args.summary, 1e3),
          status: safeStr(args.status, 40) || void 0,
          tags: Array.isArray(args.tags) ? args.tags : void 0,
          data: args.data && typeof args.data === "object" ? args.data : void 0
        });
        return { ok: true, payload: result };
      }
    },
    {
      name: `${options.appId}_delete_item`,
      description: `Delete an item from ${manifest.name}.`,
      inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
      handler: async (args) => {
        const id = safeStr(args.id, 80);
        if (!id) return { ok: false, code: -32602, message: "id is required." };
        const store = await loadStore();
        const next = store.items.filter((it) => it.id !== id);
        if (next.length === store.items.length) return { ok: false, code: -32004, message: `Item not found: ${id}` };
        store.items = next;
        store.links = store.links.filter((l) => l.sourceItemId !== id);
        await saveStore(store);
        return { ok: true, payload: { deleted: true, id } };
      }
    },
    {
      name: `${options.appId}_link_cross_app`,
      description: `Create a typed cross-app link from a ${manifest.name} item to an item in another Calque app.`,
      inputSchema: {
        type: "object",
        properties: {
          sourceItemId: { type: "string" },
          targetAppId: { type: "string" },
          targetItemId: { type: "string" },
          relation: { type: "string" },
          label: { type: "string" }
        },
        required: ["sourceItemId", "targetAppId", "targetItemId"]
      },
      handler: async (args) => {
        const sourceItemId = safeStr(args.sourceItemId, 80);
        const targetAppId = safeStr(args.targetAppId, 32);
        const targetItemId = safeStr(args.targetItemId, 80);
        if (!sourceItemId || !targetItemId || !(targetAppId in CALQUE_APP_MANIFESTS)) {
          return { ok: false, code: -32602, message: "sourceItemId, valid targetAppId, and targetItemId are required." };
        }
        const link = await createLink({
          sourceItemId,
          targetAppId,
          targetItemId,
          relation: safeStr(args.relation, 32, "references"),
          label: safeStr(args.label, 120) || void 0
        });
        return { ok: true, payload: link };
      }
    },
    {
      name: `${options.appId}_list_links`,
      description: `List outgoing cross-app links from ${manifest.name}.`,
      inputSchema: { type: "object", properties: { itemId: { type: "string" } } },
      handler: async (args) => {
        const store = await loadStore();
        const itemId = safeStr(args.itemId, 80);
        const links = itemId ? store.links.filter((l) => l.sourceItemId === itemId) : store.links;
        return { ok: true, payload: { count: links.length, links } };
      }
    },
    {
      name: `${options.appId}_get_embed_contract`,
      description: `Return the versioned cross-app embed contract for a ${manifest.name} item.`,
      inputSchema: {
        type: "object",
        properties: { id: { type: "string" }, targetAppId: { type: "string" }, mode: { type: "string" } },
        required: ["id"]
      },
      handler: async (args) => {
        const id = safeStr(args.id, 80);
        const targetAppId = safeStr(args.targetAppId, 32) || "hq";
        if (!id || !(targetAppId in CALQUE_APP_MANIFESTS)) {
          return { ok: false, code: -32602, message: "id and valid targetAppId are required." };
        }
        const store = await loadStore();
        const found = store.items.find((it) => it.id === id);
        return {
          ok: true,
          payload: buildCrossAppEmbedContract(
            { appId: options.appId, entityType: "file", entityId: id, title: found?.title },
            targetAppId,
            { mode: args.mode === "interactive" ? "interactive" : "view" }
          )
        };
      }
    }
  ];
  const allLocalTools = [...standardTools, ...options.extraMcpTools || []];
  const toolMap = new Map(allLocalTools.map((t) => [t.name, t]));
  const allToolDefs = [
    ...options.externalMcp?.tools || [],
    ...allLocalTools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))
  ];
  if (!options.externalMcp) {
    app.get("/api/mcp", (_req, res) => {
      res.json({
        ok: true,
        name: `calque-${options.appId}-mcp`,
        appId: options.appId,
        version: CALQUE_CONTRACT_VERSION,
        transport: "http",
        protocolVersion: "2024-11-05",
        tools: allToolDefs
      });
    });
    app.post("/api/mcp", requireAuth("read"), async (req, res) => {
      const envCheck = validateMcpJsonRpcEnvelope(req.body);
      const rawId = req.body && typeof req.body === "object" ? req.body.id ?? null : null;
      if (!envCheck.ok) {
        res.status(400).json({ jsonrpc: "2.0", id: rawId, error: { code: -32600, message: envCheck.error } });
        return;
      }
      const { id, method, params } = envCheck.request;
      if (method === "initialize") {
        res.json({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: "2024-11-05",
            capabilities: { tools: {} },
            serverInfo: { name: `calque-${options.appId}-mcp`, version: CALQUE_CONTRACT_VERSION }
          }
        });
        return;
      }
      if (method === "tools/list") {
        res.json({ jsonrpc: "2.0", id, result: { tools: allToolDefs } });
        return;
      }
      if (method === "tools/call") {
        const toolName = safeStr(params?.name, 80);
        const args = params?.arguments && typeof params.arguments === "object" ? params.arguments : {};
        const tool = toolMap.get(toolName);
        if (!tool) {
          res.json({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unsupported MCP tool: ${toolName || "unknown"}` } });
          return;
        }
        try {
          const outcome = await tool.handler(args, ctx);
          if (!outcome.ok) {
            res.json({ jsonrpc: "2.0", id, error: { code: outcome.code, message: outcome.message } });
            return;
          }
          res.json({
            jsonrpc: "2.0",
            id,
            result: { content: [{ type: "text", text: JSON.stringify(outcome.payload, null, 2) }] }
          });
        } catch (err) {
          res.json({
            jsonrpc: "2.0",
            id,
            error: { code: -32603, message: err instanceof Error ? err.message : "Internal MCP error." }
          });
        }
        return;
      }
      res.status(400).json({ jsonrpc: "2.0", id, error: { code: -32600, message: `Unsupported MCP method: ${method}` } });
    });
  }
  if (options.staticDistDir && fs.existsSync(path.join(options.staticDistDir, "index.html"))) {
    app.use(express.static(options.staticDistDir));
    app.use((req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      res.sendFile(path.join(options.staticDistDir, "index.html"));
    });
  }
  const host = process.env.HOST?.trim() || "127.0.0.1";
  const start = () => app.listen(port, host, () => {
    console.log(
      `${manifest.name} standalone service v${CALQUE_CONTRACT_VERSION} running on http://${host === "0.0.0.0" ? "localhost" : host}:${port} (data: ${dataDir})`
    );
  });
  return { app, port, dataDir, ctx, start };
}

// packages/sdk/src/index.ts
var CalqueApiError = class extends Error {
  status;
  path;
  body;
  constructor(message, status, path3, body) {
    super(message);
    this.name = "CalqueApiError";
    this.status = status;
    this.path = path3;
    this.body = body;
  }
};
var CalqueMcpClient = class {
  requestJson;
  rpcSeq = 0;
  constructor(requestJson) {
    this.requestJson = requestJson;
  }
  async discover() {
    return this.requestJson(CALQUE_REST_ROUTES.mcp, { method: "GET" });
  }
  async initialize() {
    return this.requestJson(CALQUE_REST_ROUTES.mcp, {
      method: "POST",
      body: JSON.stringify({ jsonrpc: "2.0", id: ++this.rpcSeq, method: "initialize" })
    });
  }
  async listTools() {
    const res = await this.requestJson(CALQUE_REST_ROUTES.mcp, {
      method: "POST",
      body: JSON.stringify({ jsonrpc: "2.0", id: ++this.rpcSeq, method: "tools/list" })
    });
    if (res.error) throw new CalqueApiError(res.error.message, 400, CALQUE_REST_ROUTES.mcp, res.error);
    return res.result?.tools || [];
  }
  async callTool(name, args = {}) {
    const res = await this.requestJson(
      CALQUE_REST_ROUTES.mcp,
      {
        method: "POST",
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: ++this.rpcSeq,
          method: "tools/call",
          params: { name, arguments: args }
        })
      }
    );
    if (res.error) {
      throw new CalqueApiError(res.error.message, 400, CALQUE_REST_ROUTES.mcp, res.error);
    }
    const rawText = res.result?.content?.[0]?.text;
    if (!rawText) return res.result;
    try {
      return JSON.parse(rawText);
    } catch {
      return rawText;
    }
  }
};
var CalqueAppClient = class {
  appId;
  baseUrl;
  mcp;
  options;
  constructor(appId, options) {
    this.appId = appId;
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.options = options;
    this.mcp = new CalqueMcpClient((p, init) => this.requestJson(p, init));
  }
  async requestJson(path3, init = {}) {
    const fetchFn = this.options.fetchImpl || fetch;
    const token = this.options.getToken ? await this.options.getToken() : this.options.token;
    const headers = {
      "Content-Type": "application/json",
      ...init.headers
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetchFn(`${this.baseUrl}${path3}`, { ...init, headers });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const msg = json && typeof json.error === "string" && json.error || `Calque ${this.appId} API error (${res.status}) for ${path3}`;
      throw new CalqueApiError(msg, res.status, path3, json ?? text);
    }
    return json;
  }
  async health() {
    return this.requestJson(CALQUE_REST_ROUTES.health, { method: "GET" });
  }
  async createGuestSession(scope = "read-write") {
    return this.requestJson(CALQUE_REST_ROUTES.guestAuth, {
      method: "POST",
      body: JSON.stringify({ scope })
    });
  }
  async listItems(params) {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.type) qs.set("type", params.type);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    const res = await this.requestJson(
      `${CALQUE_REST_ROUTES.appItems(this.appId)}${suffix}`,
      { method: "GET" }
    );
    return res.items || [];
  }
  async getItem(id) {
    const res = await this.requestJson(
      CALQUE_REST_ROUTES.appItemById(this.appId, id),
      { method: "GET" }
    );
    return res.item;
  }
  async upsertItem(input) {
    return this.requestJson(CALQUE_REST_ROUTES.appItems(this.appId), {
      method: "POST",
      body: JSON.stringify(input)
    });
  }
  async deleteItem(id) {
    await this.requestJson(CALQUE_REST_ROUTES.appItemById(this.appId, id), { method: "DELETE" });
  }
  async createLink(input) {
    const res = await this.requestJson(
      CALQUE_REST_ROUTES.appLinks(this.appId),
      { method: "POST", body: JSON.stringify(input) }
    );
    return res.link;
  }
  async listLinks(itemId) {
    const suffix = itemId ? `?itemId=${encodeURIComponent(itemId)}` : "";
    const res = await this.requestJson(
      `${CALQUE_REST_ROUTES.appLinks(this.appId)}${suffix}`,
      { method: "GET" }
    );
    return res.links || [];
  }
  async getEmbedContract(id, targetAppId, options) {
    const qs = new URLSearchParams({ target: targetAppId });
    if (options?.mode) qs.set("mode", options.mode);
    if (options?.origin) qs.set("origin", options.origin);
    const res = await this.requestJson(
      `${CALQUE_REST_ROUTES.appEmbed(this.appId, id)}?${qs.toString()}`,
      { method: "GET" }
    );
    return res.embed;
  }
};
function createAppClient(appId, options) {
  return new CalqueAppClient(appId, options);
}

// apps/hq/server.ts
function resolveSiblingUrl(appId) {
  const envKey = `${appId.toUpperCase()}_SERVICE_URL`;
  return (process.env[envKey] || `http://localhost:${CALQUE_APP_MANIFESTS[appId].defaultPort}`).replace(/\/+$/, "");
}
var SIBLING_APP_IDS = [
  "schema",
  "deck",
  "frame",
  "flow",
  "plan",
  "atlas",
  "sketch",
  "workshop"
];
var service = createCalqueAppServer({
  appId: "hq",
  defaultItemType: "workspace_note",
  staticDistDir: path2.resolve(import.meta.dirname, "..", "..", "dist"),
  registerCustomRoutes: (app, ctx) => {
    app.get("/api/suite/apps", (_req, res) => {
      res.json({
        ok: true,
        apps: Object.values(CALQUE_APP_MANIFESTS).map((m) => ({
          ...m,
          serviceUrl: m.id === "hq" ? `http://localhost:${service.port}` : resolveSiblingUrl(m.id)
        }))
      });
    });
    app.get("/api/suite/health", ctx.requireAuth("read"), async (_req, res) => {
      const checks = await Promise.all(
        SIBLING_APP_IDS.map(async (appId) => {
          const url = resolveSiblingUrl(appId);
          try {
            const h = await createAppClient(appId, { baseUrl: url }).health();
            return { appId, url, ok: h.ok, service: h.status, storageReady: h.storageReady };
          } catch (err) {
            return {
              appId,
              url,
              ok: false,
              error: err instanceof Error ? err.message : "Unreachable"
            };
          }
        })
      );
      res.json({ ok: true, hqOk: true, apps: checks });
    });
    app.get("/api/suite/search", ctx.requireAuth("read"), async (req, res) => {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      const ssoToken = signCalqueSessionToken({ sub: "hq_federation", scope: "read" }, ctx.sessionSecret);
      const results = await Promise.all(
        SIBLING_APP_IDS.map(async (appId) => {
          const client = createAppClient(appId, {
            baseUrl: resolveSiblingUrl(appId),
            token: ssoToken
          });
          try {
            const items = await client.listItems(q ? { q } : void 0);
            return { appId, ok: true, items };
          } catch (err) {
            return {
              appId,
              ok: false,
              error: err instanceof Error ? err.message : "Unreachable",
              items: []
            };
          }
        })
      );
      res.json({ ok: true, query: q, results });
    });
  },
  extraMcpTools: [
    {
      name: "hq_list_apps",
      description: "List all 9 Calque suite apps, their default ports, REST base paths, and MCP endpoints.",
      inputSchema: { type: "object", properties: {} },
      handler: async () => ({
        ok: true,
        payload: {
          apps: Object.values(CALQUE_APP_MANIFESTS).map((m) => ({
            ...m,
            serviceUrl: m.id === "hq" ? `http://localhost:${service.port}` : resolveSiblingUrl(m.id)
          }))
        }
      })
    },
    {
      name: "hq_search_federated",
      description: "Search items across all reachable sibling Calque apps over HTTP using SSO.",
      inputSchema: {
        type: "object",
        properties: { q: { type: "string" } }
      },
      handler: async (args, ctx) => {
        const q = typeof args.q === "string" ? args.q.trim() : "";
        const ssoToken = signCalqueSessionToken({ sub: "hq_mcp_search", scope: "read" }, ctx.sessionSecret);
        const results = await Promise.all(
          SIBLING_APP_IDS.map(async (appId) => {
            try {
              const client = createAppClient(appId, {
                baseUrl: resolveSiblingUrl(appId),
                token: ssoToken
              });
              const items = await client.listItems(q ? { q } : void 0);
              return { appId, ok: true, count: items.length, items };
            } catch (err) {
              return {
                appId,
                ok: false,
                error: err instanceof Error ? err.message : "Unreachable",
                count: 0,
                items: []
              };
            }
          })
        );
        return { ok: true, payload: { query: q, results } };
      }
    },
    {
      name: "hq_dispatch_mcp",
      description: "Dispatch an MCP tool call to any sibling Calque app over its independent /api/mcp endpoint.",
      inputSchema: {
        type: "object",
        properties: {
          targetAppId: { type: "string" },
          toolName: { type: "string" },
          arguments: { type: "object" }
        },
        required: ["targetAppId", "toolName"]
      },
      handler: async (args, ctx) => {
        const targetAppId = typeof args.targetAppId === "string" ? args.targetAppId.trim() : "";
        const toolName = typeof args.toolName === "string" ? args.toolName.trim() : "";
        if (!targetAppId || !(targetAppId in CALQUE_APP_MANIFESTS) || targetAppId === "hq" || !toolName) {
          return { ok: false, code: -32602, message: "Valid sibling targetAppId and toolName are required." };
        }
        const ssoToken = signCalqueSessionToken({ sub: "hq_mcp_router", scope: "read-write" }, ctx.sessionSecret);
        const client = createAppClient(targetAppId, {
          baseUrl: resolveSiblingUrl(targetAppId),
          token: ssoToken
        });
        const forwardedArgs = args.arguments && typeof args.arguments === "object" ? args.arguments : {};
        const payload = await client.mcp.callTool(toolName, forwardedArgs);
        return { ok: true, payload: { targetAppId, toolName, result: payload } };
      }
    }
  ]
});
service.start();
