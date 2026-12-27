// apps/sketch/server.ts
import crypto9 from "node:crypto";
import path4 from "node:path";

// packages/service-kit/src/index.ts
import express from "express";
import crypto2 from "crypto";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";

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
  const dataDir2 = path.resolve(
    options.dataDir || process.env[`${envPrefix}_DATA_DIR`] || process.env.DATA_DIR || path.join(process.cwd(), `.velum-data-${options.appId}`)
  );
  const sessionSecret = resolveSessionSecret(process.env);
  const storePath = path.join(dataDir2, `${options.appId}-store.json`);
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
    await fsp.mkdir(dataDir2, { recursive: true });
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
    dataDir: dataDir2,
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
      `${manifest.name} standalone service v${CALQUE_CONTRACT_VERSION} running on http://${host === "0.0.0.0" ? "localhost" : host}:${port} (data: ${dataDir2})`
    );
  });
  return { app, port, dataDir: dataDir2, ctx, start };
}

// packages/storage/src/index.ts
import crypto3 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
import { createRequire } from "node:module";
var require2 = createRequire(import.meta.url);
function loadNodeSqlite() {
  const mod = require2("node:sqlite");
  if (!mod || typeof mod.DatabaseSync !== "function") {
    throw new Error("Built-in node:sqlite (DatabaseSync) is unavailable in this Node runtime.");
  }
  return mod;
}
function resolveEncryptionKey(dataDir2) {
  const envKey = process.env.CALQUE_ENCRYPTION_KEY?.trim();
  if (envKey) {
    if (/^[0-9a-fA-F]{64}$/.test(envKey)) {
      return Buffer.from(envKey, "hex");
    }
    return crypto3.createHash("sha256").update(envKey, "utf8").digest();
  }
  fs2.mkdirSync(dataDir2, { recursive: true });
  const keyFile = path2.join(dataDir2, ".calque-vault.key");
  try {
    const existing = fs2.readFileSync(keyFile, "utf8").trim();
    if (/^[0-9a-fA-F]{64}$/.test(existing)) {
      return Buffer.from(existing, "hex");
    }
  } catch {
  }
  const generated = crypto3.randomBytes(32).toString("hex");
  fs2.writeFileSync(keyFile, generated, { encoding: "utf8", mode: 384 });
  return Buffer.from(generated, "hex");
}
function encryptAesGcm(plaintext, key) {
  const iv = crypto3.randomBytes(12);
  const cipher = crypto3.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}
function decryptAesGcm(payload, key) {
  if (!payload || !payload.startsWith("enc:v1:")) return null;
  const parts = payload.split(":");
  if (parts.length !== 5) return null;
  try {
    const iv = Buffer.from(parts[2], "base64url");
    const tag = Buffer.from(parts[3], "base64url");
    const ciphertext = Buffer.from(parts[4], "base64url");
    const decipher = crypto3.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}
var SqliteStorageAdapter = class {
  constructor(dataDir2, dbFileName = "calque.db") {
    this.engine = "sqlite";
    this.inTx = false;
    fs2.mkdirSync(dataDir2, { recursive: true });
    this.location = path2.join(path2.resolve(dataDir2), dbFileName);
    this.key = resolveEncryptionKey(dataDir2);
    const { DatabaseSync } = loadNodeSqlite();
    this.db = new DatabaseSync(this.location);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
    `);
    this.runMigrations();
  }
  runMigrations() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS calque_migrations (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);
    const applied = new Set(
      this.db.prepare("SELECT id FROM calque_migrations").all().map((r) => Number(r.id))
    );
    const migrations = [
      {
        id: 1,
        name: "create_calque_kv",
        sql: `
          CREATE TABLE IF NOT EXISTS calque_kv (
            namespace TEXT NOT NULL,
            key TEXT NOT NULL,
            value_json TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (namespace, key)
          );
          CREATE INDEX IF NOT EXISTS idx_calque_kv_ns ON calque_kv(namespace);
        `
      },
      {
        id: 2,
        name: "create_calque_oauth_vault",
        sql: `
          CREATE TABLE IF NOT EXISTS calque_oauth_vault (
            session_id TEXT NOT NULL,
            provider TEXT NOT NULL,
            secret_enc TEXT NOT NULL,
            expires_at INTEGER NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (session_id, provider)
          );
          CREATE INDEX IF NOT EXISTS idx_calque_oauth_exp ON calque_oauth_vault(expires_at);
        `
      }
    ];
    const insertMig = this.db.prepare(
      "INSERT INTO calque_migrations (id, name, applied_at) VALUES (?, ?, ?)"
    );
    for (const mig of migrations) {
      if (applied.has(mig.id)) continue;
      this.transaction(() => {
        this.db.exec(mig.sql);
        insertMig.run(mig.id, mig.name, (/* @__PURE__ */ new Date()).toISOString());
      });
    }
  }
  get(namespace, key) {
    const row = this.db.prepare("SELECT value_json FROM calque_kv WHERE namespace = ? AND key = ?").get(namespace, key);
    if (!row || typeof row.value_json !== "string") return null;
    try {
      return JSON.parse(row.value_json);
    } catch {
      return null;
    }
  }
  set(namespace, key, value) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const json = JSON.stringify(value);
    this.db.prepare(
      `INSERT INTO calque_kv (namespace, key, value_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(namespace, key) DO UPDATE SET
           value_json = excluded.value_json,
           updated_at = excluded.updated_at`
    ).run(namespace, key, json, now);
  }
  delete(namespace, key) {
    const res = this.db.prepare("DELETE FROM calque_kv WHERE namespace = ? AND key = ?").run(namespace, key);
    return Number(res.changes || 0) > 0;
  }
  list(namespace) {
    const rows = this.db.prepare("SELECT key, value_json, updated_at FROM calque_kv WHERE namespace = ? ORDER BY updated_at DESC").all(namespace);
    const out = [];
    for (const row of rows) {
      if (typeof row.key !== "string" || typeof row.value_json !== "string") continue;
      try {
        out.push({
          key: row.key,
          value: JSON.parse(row.value_json),
          updatedAt: typeof row.updated_at === "string" ? row.updated_at : ""
        });
      } catch {
      }
    }
    return out;
  }
  transaction(fn) {
    if (this.inTx) return fn();
    this.inTx = true;
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (err) {
      try {
        this.db.exec("ROLLBACK");
      } catch {
      }
      throw err;
    } finally {
      this.inTx = false;
    }
  }
  encryptSecret(plaintext) {
    return encryptAesGcm(plaintext, this.key);
  }
  decryptSecret(ciphertext) {
    return decryptAesGcm(ciphertext, this.key);
  }
  close() {
    this.db.close();
  }
};
var adapterCache = /* @__PURE__ */ new Map();
function getStorageAdapter(opts) {
  const dbUrl = (opts.databaseUrl ?? process.env.DATABASE_URL ?? "").trim();
  if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
    throw new Error(
      'PostgreSQL adapter configured via DATABASE_URL, but the "pg" driver is not installed yet. Install "pg" or unset DATABASE_URL to use built-in SQLite.'
    );
  }
  const dbFileName = opts.dbFileName || "calque.db";
  const cacheKey = path2.resolve(opts.dataDir, dbFileName);
  const existing = adapterCache.get(cacheKey);
  if (existing) return existing;
  const created = new SqliteStorageAdapter(opts.dataDir, dbFileName);
  adapterCache.set(cacheKey, created);
  return created;
}
function closeAllStorageAdapters() {
  for (const adapter of adapterCache.values()) {
    try {
      adapter.close();
    } catch {
    }
  }
  adapterCache.clear();
}

// packages/storage/src/collabStore.ts
import crypto4 from "node:crypto";
function cleanSafeKey(raw, maxLen = 120) {
  return raw.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, maxLen);
}
function getYjsRoomSnapshot(storage2, roomId) {
  return storage2.get("yjs_snapshots", cleanSafeKey(roomId));
}
function saveBoardVersion(storage2, input) {
  const fileKey = cleanSafeKey(input.fileId);
  return storage2.transaction(() => {
    const list = storage2.get("board_versions", fileKey) || [];
    const nextRev = list.reduce((max, v) => Math.max(max, v.rev || 0), 0) + 1;
    const rec = {
      id: `bver_${crypto4.randomBytes(6).toString("hex")}`,
      fileId: fileKey,
      rev: nextRev,
      label: (input.label || "Checkpoint").trim().slice(0, 120),
      authorLabel: (input.authorLabel || "User").trim().slice(0, 80),
      elementCount: input.elements.length,
      elements: input.elements.slice(0, 3e3),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("board_versions", fileKey, [rec, ...list].slice(0, 100));
    return rec;
  });
}
function computeBoardVersionDiff(fromVer, toVer) {
  const fromMap = new Map(fromVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
  const toMap = new Map(toVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
  let addedCount = 0;
  let removedCount = 0;
  let changedCount = 0;
  for (const [id, raw] of toMap.entries()) {
    if (!fromMap.has(id)) addedCount += 1;
    else if (fromMap.get(id) !== raw) changedCount += 1;
  }
  for (const id of fromMap.keys()) {
    if (!toMap.has(id)) removedCount += 1;
  }
  return { fromRev: fromVer.rev, toRev: toVer.rev, addedCount, removedCount, changedCount };
}

// packages/canvas-engine/src/index.ts
function computeCanvasBounds(elements) {
  const active = elements.filter((e) => !e.isDeleted);
  if (active.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of active) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + Math.max(0, el.width));
    maxY = Math.max(maxY, el.y + Math.max(0, el.height));
  }
  const width = Math.max(0, maxX - minX);
  const height = Math.max(0, maxY - minY);
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    centerX: minX + width / 2,
    centerY: minY + height / 2
  };
}

// server/routes/collabCoreRoutes.ts
import crypto7 from "node:crypto";

// packages/auth-sync/src/sharePass.ts
import crypto5 from "node:crypto";
function hashShareToken(rawToken) {
  return crypto5.createHash("sha256").update(rawToken).digest("hex");
}
function hashSharePassword(password) {
  const salt = crypto5.randomBytes(16).toString("hex");
  const derived = crypto5.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}
function verifySharePassword(password, storedHash) {
  const [salt, hex] = storedHash.split(":");
  if (!salt || !hex) return false;
  const derived = crypto5.scryptSync(password, salt, 32);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto5.timingSafeEqual(derived, expected);
}
function generateSharePass(input) {
  const plaintextToken = `csp_${crypto5.randomBytes(20).toString("base64url")}`;
  const role = input.role === "editor" || input.role === "commenter" ? input.role : "viewer";
  const expiresAt = typeof input.expiresInHours === "number" && input.expiresInHours > 0 ? new Date(Date.now() + input.expiresInHours * 36e5).toISOString() : void 0;
  const record = {
    id: `sp_${crypto5.randomBytes(6).toString("hex")}`,
    fileId: input.fileId,
    tokenHash: hashShareToken(plaintextToken),
    tokenPrefix: plaintextToken.slice(0, 10),
    role,
    passwordHash: input.password?.trim() ? hashSharePassword(input.password.trim()) : void 0,
    allowedDomains: (input.allowedDomains || []).map((d) => d.trim().toLowerCase().replace(/^@/, "")).filter(Boolean).slice(0, 20),
    expiresAt,
    maxUses: typeof input.maxUses === "number" && input.maxUses > 0 ? Math.floor(input.maxUses) : void 0,
    usesCount: 0,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  return { record, plaintextToken };
}
function evaluateSharePassAccess(pass, input = {}) {
  const now = input.nowMs ?? Date.now();
  if (pass.revokedAt) return { ok: false, status: 403, reason: "Share pass has been revoked." };
  if (pass.expiresAt && now > Date.parse(pass.expiresAt)) {
    return { ok: false, status: 403, reason: "Share pass has expired." };
  }
  if (pass.maxUses !== void 0 && pass.usesCount >= pass.maxUses) {
    return { ok: false, status: 403, reason: "Share pass reached its maximum uses." };
  }
  if (pass.allowedDomains.length > 0) {
    const email = (input.email || "").trim().toLowerCase();
    const domain = email.includes("@") ? email.split("@")[1] : "";
    if (!domain || !pass.allowedDomains.includes(domain)) {
      return { ok: false, status: 403, reason: "Email domain is not permitted by this share pass." };
    }
  }
  if (pass.passwordHash) {
    if (!input.password || !verifySharePassword(input.password, pass.passwordHash)) {
      return { ok: false, status: 403, reason: "Password required or incorrect." };
    }
  }
  return { ok: true, role: pass.role };
}

// server/services/mediaStore.ts
import crypto6 from "node:crypto";
import fs3 from "node:fs/promises";
import path3 from "node:path";
var ALLOWED_MIME = /* @__PURE__ */ new Map([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
  ["image/svg+xml", ".svg"],
  ["audio/webm", ".webm"],
  ["audio/mp4", ".m4a"],
  ["audio/mpeg", ".mp3"],
  ["video/webm", ".webm"],
  ["video/mp4", ".mp4"],
  ["application/pdf", ".pdf"]
]);
var MAX_BYTES = 25 * 1024 * 1024;
async function saveMediaObject(dataDir2, input) {
  const mimeType = input.mimeType.split(";")[0].trim().toLowerCase();
  const ext = ALLOWED_MIME.get(mimeType);
  if (!ext) {
    return { ok: false, error: `Unsupported media type: ${mimeType || "unknown"}` };
  }
  const cleanB64 = input.base64.replace(/^data:[^;]+;base64,/, "");
  const buf = Buffer.from(cleanB64, "base64");
  if (buf.length === 0) return { ok: false, error: "Media payload is empty." };
  if (buf.length > MAX_BYTES) return { ok: false, error: "Media payload exceeds 25 MiB limit." };
  if (mimeType === "image/png" && !buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { ok: false, error: "Invalid PNG file signature." };
  }
  if (mimeType === "image/jpeg" && !(buf[0] === 255 && buf[1] === 216 && buf[2] === 255)) {
    return { ok: false, error: "Invalid JPEG file signature." };
  }
  if (mimeType === "application/pdf" && buf.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return { ok: false, error: "Invalid PDF file signature." };
  }
  if (mimeType === "image/svg+xml" && /<script\b|on\w+\s*=|javascript:/i.test(buf.toString("utf8"))) {
    return { ok: false, error: "SVG payload rejected: active script content is not permitted." };
  }
  const key = `med_${Date.now()}_${crypto6.randomBytes(6).toString("hex")}${ext}`;
  const mediaDir = path3.join(dataDir2, "media");
  await fs3.mkdir(mediaDir, { recursive: true });
  await fs3.writeFile(path3.join(mediaDir, key), buf);
  await fs3.writeFile(path3.join(mediaDir, `${key}.mime`), mimeType, "utf8");
  return {
    ok: true,
    meta: {
      key,
      mimeType,
      bytes: buf.length,
      url: `/api/media/${key}`,
      backend: "local",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    }
  };
}
async function readMediaObject(dataDir2, rawKey) {
  const safeKey = path3.basename(rawKey).replace(/[^a-zA-Z0-9_.-]/g, "");
  if (!safeKey || safeKey !== rawKey || safeKey.endsWith(".mime")) {
    return { ok: false };
  }
  const fullPath = path3.join(dataDir2, "media", safeKey);
  try {
    const bytes = await fs3.readFile(fullPath);
    const mimeType = await fs3.readFile(`${fullPath}.mime`, "utf8").catch(() => "application/octet-stream");
    return { ok: true, bytes, mimeType: mimeType.trim() || "application/octet-stream" };
  } catch {
    return { ok: false };
  }
}

// server/services/redisPubSub.ts
import { EventEmitter } from "node:events";
var InMemoryRoomBus = class {
  constructor() {
    this.mode = "in-memory";
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(500);
  }
  publish(roomId, payload) {
    this.emitter.emit(`calque:room:${roomId}`, payload);
  }
  subscribe(roomId, handler) {
    const ch = `calque:room:${roomId}`;
    this.emitter.on(ch, handler);
    return () => {
      this.emitter.off(ch, handler);
    };
  }
  ping() {
    return true;
  }
  close() {
    this.emitter.removeAllListeners();
  }
};
var singleton = new InMemoryRoomBus();
function getRoomBroadcastBus() {
  return singleton;
}

// server/routes/collabCoreRoutes.ts
function safeStr2(v, maxLen, fallback = "") {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : fallback;
}
function registerCollabCoreRoutes(app, deps) {
  const { appId, dataDir: dataDir2, requireAuth } = deps;
  const storage2 = getStorageAdapter({ dataDir: dataDir2 });
  const bus = getRoomBroadcastBus();
  app.get("/api/ready", (_req, res) => {
    try {
      storage2.set("_health", `ready_${appId}`, { ts: Date.now() });
      res.json({
        ok: true,
        ready: true,
        service: appId,
        storageEngine: storage2.engine,
        pubsubMode: bus.mode,
        redisConfigured: Boolean(process.env.REDIS_URL),
        s3Configured: Boolean(process.env.S3_ENDPOINT && process.env.S3_BUCKET),
        turnConfigured: Boolean(process.env.TURN_URLS)
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        ready: false,
        error: err instanceof Error ? err.message : "Storage unavailable"
      });
    }
  });
  app.get("/api/rooms/:roomId/snapshot", requireAuth("read"), (req, res) => {
    const snap = getYjsRoomSnapshot(storage2, String(req.params.roomId || ""));
    if (!snap) {
      res.json({ ok: true, exists: false, snapshot: null });
      return;
    }
    res.json({ ok: true, exists: true, snapshot: snap });
  });
  app.get("/api/collections", requireAuth("read"), (_req, res) => {
    const rows = storage2.list("board_collections");
    const items = rows.map((r) => r.value).filter((c) => c.appId === appId).sort((a, b) => a.sortOrder - b.sortOrder);
    res.json({ ok: true, collections: items });
  });
  app.post("/api/collections", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const name = safeStr2(body.name, 100);
    if (!name) {
      res.status(400).json({ ok: false, error: "Collection name is required." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `col_${crypto7.randomBytes(6).toString("hex")}`,
      appId,
      name,
      icon: safeStr2(body.icon, 40) || void 0,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 0,
      isPrivate: Boolean(body.isPrivate),
      createdAt: now,
      updatedAt: now
    };
    storage2.set("board_collections", rec.id, rec);
    res.status(201).json({ ok: true, collection: rec });
  });
  app.patch("/api/collections/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const existing = storage2.get("board_collections", id);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Collection not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = {
      ...existing,
      name: body.name !== void 0 ? safeStr2(body.name, 100, existing.name) : existing.name,
      icon: body.icon !== void 0 ? safeStr2(body.icon, 40) : existing.icon,
      isPrivate: typeof body.isPrivate === "boolean" ? body.isPrivate : existing.isPrivate,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : existing.sortOrder,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("board_collections", id, updated);
    res.json({ ok: true, collection: updated });
  });
  app.delete("/api/collections/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage2.delete("board_collections", id)) {
      res.status(404).json({ ok: false, error: "Collection not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.get("/api/boards/:fileId/versions", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const list = storage2.get("board_versions", fileId) || [];
    res.json({
      ok: true,
      fileId,
      versions: list.map(({ elements: _e, ...meta }) => meta)
    });
  });
  app.post("/api/boards/:fileId/versions", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements : [];
    const created = saveBoardVersion(storage2, {
      fileId,
      label: safeStr2(body.label, 120) || "Checkpoint",
      authorLabel: safeStr2(body.author, 80) || "User",
      elements
    });
    const { elements: _e, ...meta } = created;
    res.status(201).json({ ok: true, version: meta });
  });
  app.get("/api/boards/:fileId/versions/:versionId", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const vid = cleanSafeKey(String(req.params.versionId || ""), 64);
    const list = storage2.get("board_versions", fileId) || [];
    const found = list.find((v) => v.id === vid);
    if (!found) {
      res.status(404).json({ ok: false, error: "Version not found." });
      return;
    }
    res.json({ ok: true, version: found });
  });
  app.get("/api/boards/:fileId/versions/:fromId/diff/:toId", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const list = storage2.get("board_versions", fileId) || [];
    const fromVer = list.find((v) => v.id === String(req.params.fromId || ""));
    const toVer = list.find((v) => v.id === String(req.params.toId || ""));
    if (!fromVer || !toVer) {
      res.status(404).json({ ok: false, error: "One or both versions not found." });
      return;
    }
    res.json({ ok: true, ...computeBoardVersionDiff(fromVer, toVer) });
  });
  app.delete("/api/boards/:fileId/versions/:versionId", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const vid = cleanSafeKey(String(req.params.versionId || ""), 64);
    const list = storage2.get("board_versions", fileId) || [];
    const next = list.filter((v) => v.id !== vid);
    if (next.length === list.length) {
      res.status(404).json({ ok: false, error: "Version not found." });
      return;
    }
    storage2.set("board_versions", fileId, next);
    res.json({ ok: true });
  });
  app.get("/api/share-passes/:fileId", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const includeRevoked = req.query.includeRevoked === "1";
    const rows = storage2.list("share_passes");
    const passes = rows.map((r) => r.value).filter((p) => p.fileId === fileId && (includeRevoked || !p.revokedAt)).map(({ tokenHash: _th, passwordHash: _ph, ...safe }) => ({
      ...safe,
      hasPassword: Boolean(_ph)
    }));
    res.json({ ok: true, passes });
  });
  app.post("/api/share-passes", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const fileId = cleanSafeKey(safeStr2(body.fileId, 120));
    if (!fileId) {
      res.status(400).json({ ok: false, error: "fileId is required." });
      return;
    }
    const roleRaw = safeStr2(body.role, 20);
    const { record, plaintextToken } = generateSharePass({
      fileId,
      role: roleRaw,
      password: typeof body.password === "string" ? body.password : void 0,
      allowedDomains: Array.isArray(body.allowedDomains) ? body.allowedDomains : [],
      expiresInHours: typeof body.expiresInHours === "number" ? body.expiresInHours : void 0,
      maxUses: typeof body.maxUses === "number" ? body.maxUses : void 0
    });
    storage2.set("share_passes", record.id, record);
    const { tokenHash: _th, passwordHash: _ph, ...safe } = record;
    res.status(201).json({
      ok: true,
      pass: { ...safe, hasPassword: Boolean(_ph) },
      token: plaintextToken
    });
  });
  app.post("/api/share-passes/verify", (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rawToken = safeStr2(body.token, 200);
    if (!rawToken) {
      res.status(400).json({ ok: false, error: "Share pass token is required." });
      return;
    }
    const targetHashBuf = Buffer.from(hashShareToken(rawToken), "hex");
    const hit = storage2.list("share_passes").find((r) => {
      if (!r.value.tokenHash || r.value.tokenHash.length !== targetHashBuf.length * 2) return false;
      try {
        return crypto7.timingSafeEqual(Buffer.from(r.value.tokenHash, "hex"), targetHashBuf);
      } catch {
        return false;
      }
    });
    if (!hit) {
      res.status(404).json({ ok: false, error: "Share pass not found." });
      return;
    }
    const outcome = evaluateSharePassAccess(hit.value, {
      password: typeof body.password === "string" ? body.password : void 0,
      email: typeof body.email === "string" ? body.email : void 0
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ ok: false, error: outcome.reason });
      return;
    }
    const updated = { ...hit.value, usesCount: hit.value.usesCount + 1 };
    storage2.set("share_passes", updated.id, updated);
    res.json({ ok: true, fileId: updated.fileId, role: outcome.role });
  });
  app.delete("/api/share-passes/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const found = storage2.get("share_passes", id);
    if (!found) {
      res.status(404).json({ ok: false, error: "Share pass not found." });
      return;
    }
    storage2.set("share_passes", id, { ...found, revokedAt: (/* @__PURE__ */ new Date()).toISOString() });
    res.json({ ok: true });
  });
  app.get("/api/boards/:fileId/comments", requireAuth("read"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const list = storage2.get("board_comments", fileId) || [];
    res.json({ ok: true, comments: list });
  });
  app.post("/api/boards/:fileId/comments", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const text = safeStr2(body.body, 4e3);
    if (!text) {
      res.status(400).json({ ok: false, error: "Comment body is required." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `cmt_${crypto7.randomBytes(6).toString("hex")}`,
      fileId,
      author: safeStr2(body.author, 80) || "Guest",
      body: text,
      anchorX: typeof body.anchorX === "number" ? body.anchorX : void 0,
      anchorY: typeof body.anchorY === "number" ? body.anchorY : void 0,
      resolved: false,
      createdAt: now,
      updatedAt: now
    };
    const list = storage2.get("board_comments", fileId) || [];
    storage2.set("board_comments", fileId, [rec, ...list].slice(0, 500));
    bus.publish(fileId, { type: "comment_added", comment: rec });
    res.status(201).json({ ok: true, comment: rec });
  });
  app.patch("/api/boards/:fileId/comments/:id", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const cid = cleanSafeKey(String(req.params.id || ""), 64);
    const list = storage2.get("board_comments", fileId) || [];
    const idx = list.findIndex((c) => c.id === cid);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: "Comment not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = {
      ...list[idx],
      body: body.body !== void 0 ? safeStr2(body.body, 4e3, list[idx].body) : list[idx].body,
      resolved: typeof body.resolved === "boolean" ? body.resolved : list[idx].resolved,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    list[idx] = updated;
    storage2.set("board_comments", fileId, list);
    res.json({ ok: true, comment: updated });
  });
  app.delete("/api/boards/:fileId/comments/:id", requireAuth("read-write"), (req, res) => {
    const fileId = cleanSafeKey(String(req.params.fileId || ""));
    const cid = cleanSafeKey(String(req.params.id || ""), 64);
    const list = storage2.get("board_comments", fileId) || [];
    const next = list.filter((c) => c.id !== cid);
    if (next.length === list.length) {
      res.status(404).json({ ok: false, error: "Comment not found." });
      return;
    }
    storage2.set("board_comments", fileId, next);
    res.json({ ok: true });
  });
  app.post("/api/media/upload", requireAuth("read-write"), async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const base64 = typeof body.base64 === "string" ? body.base64 : "";
    const mimeType = safeStr2(body.mimeType, 100);
    const out = await saveMediaObject(dataDir2, { base64, mimeType });
    if (!out.ok) {
      res.status(400).json({ ok: false, error: out.error });
      return;
    }
    res.status(201).json({ ok: true, media: out.meta });
  });
  app.get("/api/media/:key", async (req, res) => {
    const found = await readMediaObject(dataDir2, String(req.params.key || ""));
    if (!found.ok) {
      res.status(404).json({ ok: false, error: "Media object not found." });
      return;
    }
    res.setHeader("Content-Type", found.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (found.mimeType === "image/svg+xml" || found.mimeType === "application/pdf") {
      res.setHeader("Content-Disposition", "attachment");
    }
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.send(found.bytes);
  });
}

// server/routes/traceRoutes.ts
import crypto8 from "node:crypto";
function safeStr3(v, maxLen, fallback = "") {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : fallback;
}
function convertElementsToReactWireframe(title, elements) {
  const shapes = elements.filter((e) => !e.isDeleted && e.type !== "arrow" && e.type !== "line" && e.type !== "freedraw");
  const lines = shapes.slice(0, 40).map((el, idx) => {
    const label = safeStr3(el.text || el.name, 80, `Block ${idx + 1}`).replace(/[<>{}]/g, "");
    if (el.type === "text") {
      return `      <p className="text-sm text-zinc-700">${label}</p>`;
    }
    return `      <div className="rounded-md border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-900">${label}</div>`;
  });
  const safeName = title.replace(/[^A-Za-z0-9]/g, "") || "TraceWireframe";
  return [
    `export function ${safeName}() {`,
    `  return (`,
    `    <section className="mx-auto max-w-4xl space-y-3 p-6 bg-white">`,
    `      <h1 className="text-xl font-semibold text-zinc-900">${title.replace(/[<>{}]/g, "")}</h1>`,
    ...lines,
    `    </section>`,
    `  );`,
    `}`
  ].join("\n");
}
function safeSvgColor(raw, fallback) {
  const v = safeStr3(raw, 32, fallback);
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v;
  if (/^(?:transparent|none|white|black|currentColor)$/i.test(v)) return v;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(v)) return v;
  return fallback;
}
function escapeXml(raw) {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function convertElementsToSchemaDsl(title, elements) {
  const active = elements.filter((e) => !e.isDeleted);
  const nodes = active.filter((e) => e.type !== "arrow" && e.type !== "line" && e.type !== "freedraw" && e.type !== "text");
  const arrows = active.filter((e) => e.type === "arrow" || e.type === "line");
  const keyById = /* @__PURE__ */ new Map();
  const usedKeys = /* @__PURE__ */ new Set();
  const lines = [`title ${safeStr3(title, 80, "From Trace")}`, "direction right"];
  nodes.slice(0, 80).forEach((n, idx) => {
    const rawId = String(n.id || `node_${idx + 1}`);
    const label = safeStr3(n.text || n.name, 64, `Node ${idx + 1}`).replace(/["\[\]\r\n]+/g, " ").trim();
    const baseKey = label.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 28) || `Node_${idx + 1}`;
    let key = baseKey;
    let suffix = 2;
    while (usedKeys.has(key)) {
      key = `${baseKey.slice(0, 24)}_${suffix++}`;
    }
    usedKeys.add(key);
    keyById.set(rawId, key);
    const variant = safeStr3(n.shapeVariant, 32);
    const shapeAttr = variant === "cylinder" || /postgres|redis|mongo|db|database|sql/i.test(label) ? ", shape: cylinder" : n.type === "diamond" ? ", shape: diamond" : "";
    lines.push(`${key} [label: "${label}"${shapeAttr}, color: white]`);
  });
  for (const a of arrows.slice(0, 160)) {
    const sb = a.startBinding;
    const eb = a.endBinding;
    const s = sb?.elementId ? keyById.get(sb.elementId) : null;
    const t = eb?.elementId ? keyById.get(eb.elementId) : null;
    if (s && t && s !== t) {
      const edgeLabel = safeStr3(a.text, 40).replace(/[:\r\n]+/g, " ").trim();
      lines.push(edgeLabel ? `${s} > ${t}: ${edgeLabel}` : `${s} > ${t}`);
    }
  }
  return lines.join("\n");
}
function renderTraceElementsToSvg(elements, theme = "light") {
  const active = elements.filter((e) => !e.isDeleted && e.type !== "freedraw").slice(0, 400);
  const bg = theme === "dark" ? "#0d0e12" : "#f3f4f6";
  const cardBg = theme === "dark" ? "#161820" : "#ffffff";
  const strokeDefault = theme === "dark" ? "#cbd5e1" : "#141518";
  const textDefault = theme === "dark" ? "#f2f4f8" : "#141518";
  const byId = /* @__PURE__ */ new Map();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of active) {
    const x = Number.isFinite(Number(el.x)) ? Number(el.x) : 0;
    const y = Number.isFinite(Number(el.y)) ? Number(el.y) : 0;
    const w = Math.max(24, Number.isFinite(Number(el.width)) ? Math.abs(Number(el.width)) : 120);
    const h = Math.max(24, Number.isFinite(Number(el.height)) ? Math.abs(Number(el.height)) : 56);
    if (typeof el.id === "string") byId.set(el.id, { cx: x + w / 2, cy: y + h / 2 });
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 800;
    maxY = 480;
  }
  const pad = 48;
  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.max(320, Math.min(4096, Math.ceil(maxX - minX + pad * 2)));
  const vh = Math.max(240, Math.min(4096, Math.ceil(maxY - minY + pad * 2)));
  const edges = [];
  const shapes = [];
  for (const el of active) {
    const x = Math.round(Number(el.x) || 0);
    const y = Math.round(Number(el.y) || 0);
    const w = Math.max(24, Math.round(Math.abs(Number(el.width) || 120)));
    const h = Math.max(24, Math.round(Math.abs(Number(el.height) || 56)));
    const stroke = safeSvgColor(el.strokeColor, strokeDefault);
    const fill = el.backgroundColor === "transparent" ? "none" : safeSvgColor(el.backgroundColor, cardBg);
    const rawLabel = safeStr3(el.text, 120).split("\n")[0] || "";
    const label = escapeXml(rawLabel);
    if (el.type === "arrow" || el.type === "line") {
      const sb = el.startBinding;
      const eb = el.endBinding;
      const sp = sb?.elementId ? byId.get(sb.elementId) : null;
      const ep = eb?.elementId ? byId.get(eb.elementId) : null;
      const x1 = sp ? Math.round(sp.cx) : x;
      const y1 = sp ? Math.round(sp.cy) : y;
      const x2 = ep ? Math.round(ep.cx) : x + (Number(el.width) || 80);
      const y2 = ep ? Math.round(ep.cy) : y + (Number(el.height) || 0);
      edges.push(
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.5" ${el.type === "arrow" ? 'marker-end="url(#calque-arrow)"' : ""}/>`
      );
      continue;
    }
    if (el.type === "text") {
      const fontSize = Math.max(12, Math.min(48, Number(el.fontSize) || 16));
      if (label) {
        shapes.push(
          `<text x="${x}" y="${y + fontSize}" font-family="Plus Jakarta Sans, sans-serif" font-size="${fontSize}" font-weight="600" fill="${textDefault}">${label}</text>`
        );
      }
      continue;
    }
    if (el.type === "ellipse") {
      shapes.push(
        `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>` + (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${textDefault}">${label}</text>` : "")
      );
      continue;
    }
    if (el.type === "diamond") {
      const pts = `${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`;
      shapes.push(
        `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>` + (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${textDefault}">${label}</text>` : "")
      );
      continue;
    }
    shapes.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>` + (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="${textDefault}">${label}</text>` : "")
    );
  }
  const defs = `<defs><marker id="calque-arrow" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto"><path d="M0,0 L10,4 L0,8 Z" fill="${strokeDefault}"/></marker></defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}">${defs}<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${bg}"/>${edges.join("\n")}
${shapes.join("\n")}</svg>`;
}
function registerTraceRoutes(app, deps) {
  const { dataDir: dataDir2, requireAuth } = deps;
  const storage2 = getStorageAdapter({ dataDir: dataDir2 });
  app.get("/api/trace/libraries", requireAuth("read"), (req, res) => {
    const scope = safeStr3(req.query.scope, 20);
    const items = storage2.list("trace_libraries").map((r) => r.value).filter((lib) => !scope ? true : lib.scope === scope);
    res.json({ ok: true, libraries: items });
  });
  app.post("/api/trace/libraries", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const name = safeStr3(body.name, 120);
    if (!name) {
      res.status(400).json({ ok: false, error: "Library name is required." });
      return;
    }
    const rawScope = safeStr3(body.scope, 20);
    const scope = rawScope === "team" || rawScope === "public" ? rawScope : "personal";
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `lib_${crypto8.randomBytes(6).toString("hex")}`,
      scope,
      name,
      description: safeStr3(body.description, 400),
      items: Array.isArray(body.items) ? body.items.slice(0, 200) : [],
      installsCount: 0,
      createdAt: now,
      updatedAt: now
    };
    storage2.set("trace_libraries", rec.id, rec);
    res.status(201).json({ ok: true, library: rec });
  });
  app.patch("/api/trace/libraries/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const existing = storage2.get("trace_libraries", id);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Library not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = {
      ...existing,
      name: body.name !== void 0 ? safeStr3(body.name, 120, existing.name) : existing.name,
      description: body.description !== void 0 ? safeStr3(body.description, 400) : existing.description,
      items: Array.isArray(body.items) ? body.items.slice(0, 200) : existing.items,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("trace_libraries", id, updated);
    res.json({ ok: true, library: updated });
  });
  app.delete("/api/trace/libraries/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage2.delete("trace_libraries", id)) {
      res.status(404).json({ ok: false, error: "Library not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.post("/api/trace/ai/sketch-to-code", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements : [];
    const title = safeStr3(body.title, 80, "TraceWireframe");
    const code = convertElementsToReactWireframe(title, elements);
    const genId = `tgen_${crypto8.randomBytes(6).toString("hex")}`;
    storage2.set("trace_generations", genId, {
      id: genId,
      fileId: cleanSafeKey(safeStr3(body.fileId, 120, "untitled")),
      kind: "react",
      outputText: code,
      provider: "deterministic",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    res.json({ ok: true, id: genId, provider: "deterministic", code });
  });
  app.post("/api/trace/ai/sketch-to-schema", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements : [];
    const title = safeStr3(body.title, 80, "Trace Diagram");
    const dsl = convertElementsToSchemaDsl(title, elements);
    res.json({ ok: true, provider: "deterministic", dsl, targetRoute: "/app/schema" });
  });
  app.get("/api/trace/generations", requireAuth("read"), (req, res) => {
    const fileId = safeStr3(req.query.fileId, 120);
    const items = storage2.list("trace_generations").map((r) => r.value).filter((g) => !fileId ? true : g.fileId === fileId).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 50);
    res.json({ ok: true, generations: items });
  });
  app.post("/api/trace/ai/beautify", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const raw = Array.isArray(body.elements) ? body.elements : [];
    if (raw.length > 2e3) {
      res.status(400).json({ ok: false, error: `Too many elements to beautify at once (${raw.length}; max 2,000).` });
      return;
    }
    const snap = (v) => Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) / 8) * 8;
    const beautified = raw.map((el) => {
      const t = typeof el.type === "string" ? el.type : "";
      if (t === "arrow" || t === "line" || t === "freedraw") {
        return {
          ...el,
          roughness: 0,
          bowing: 0,
          strokeWidth: t === "freedraw" ? el.strokeWidth : 1.5
        };
      }
      if (t === "text") {
        return {
          ...el,
          x: el.x !== void 0 ? snap(el.x) : el.x,
          y: el.y !== void 0 ? snap(el.y) : el.y
        };
      }
      return {
        ...el,
        x: el.x !== void 0 ? snap(el.x) : el.x,
        y: el.y !== void 0 ? snap(el.y) : el.y,
        width: el.width !== void 0 ? Math.sign(Number(el.width) || 1) * Math.max(24, Math.abs(snap(el.width))) : el.width,
        height: el.height !== void 0 ? Math.sign(Number(el.height) || 1) * Math.max(24, Math.abs(snap(el.height))) : el.height,
        roughness: 0,
        bowing: 0,
        strokeWidth: 1.5,
        fillStyle: "solid"
      };
    });
    res.json({ ok: true, provider: "deterministic", elements: beautified, count: beautified.length });
  });
  app.post("/api/trace/export", requireAuth("read"), async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements : [];
    const theme = body.theme === "dark" ? "dark" : "light";
    const format = body.format === "png" ? "png" : body.format === "json" ? "json" : "svg";
    const svg = renderTraceElementsToSvg(elements, theme);
    if (format === "svg") {
      res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
      res.send(svg);
      return;
    }
    if (format === "png") {
      try {
        const resvgMod = await import("@resvg/resvg-js");
        const png = new resvgMod.Resvg(svg, { fitTo: { mode: "zoom", value: 2 } }).render().asPng();
        res.setHeader("Content-Type", "image/png");
        res.send(Buffer.from(png));
        return;
      } catch {
        res.status(501).json({ ok: false, error: "PNG rasterizer unavailable." });
        return;
      }
    }
    res.json({ ok: true, format: "svg", svg, elementCount: elements.length });
  });
}

// apps/sketch/server.ts
var dataDir = process.env.SKETCH_DATA_DIR || path4.resolve(import.meta.dirname, ".data");
var storage = getStorageAdapter({ dataDir });
var service = createCalqueAppServer({
  appId: "sketch",
  port: 3102,
  defaultItemType: "board",
  dataDir,
  staticDistDir: path4.resolve(import.meta.dirname, "..", "..", "dist"),
  registerCustomRoutes: (app, ctx) => {
    registerCollabCoreRoutes(app, { appId: "sketch", dataDir: ctx.dataDir, requireAuth: ctx.requireAuth });
    registerTraceRoutes(app, { dataDir: ctx.dataDir, requireAuth: ctx.requireAuth });
  },
  extraMcpTools: [
    {
      name: "sketch_create_board",
      description: "Create a freehand sketch board inside Calque Trace+.",
      inputSchema: {
        type: "object",
        properties: { title: { type: "string" }, summary: { type: "string" }, elements: { type: "array" } },
        required: ["title"]
      },
      handler: async (args, ctx) => {
        const title = typeof args.title === "string" ? args.title.trim() : "";
        if (!title) return { ok: false, code: -32602, message: "title is required." };
        const elements = Array.isArray(args.elements) ? args.elements : [];
        const { item } = await ctx.upsertItem({
          itemType: "board",
          title,
          summary: typeof args.summary === "string" ? args.summary : "",
          data: { elementCount: elements.length, bounds: computeCanvasBounds(elements) }
        });
        return { ok: true, payload: item };
      }
    },
    {
      name: "sketch_list_libraries",
      description: "List personal, team, and public reusable Trace+ shape libraries.",
      inputSchema: { type: "object", properties: { scope: { type: "string" } } },
      handler: async (args) => {
        const scope = typeof args.scope === "string" ? args.scope.trim() : "";
        const libraries = storage.list("trace_libraries").map((r) => r.value).filter((l) => !scope ? true : l.scope === scope);
        return { ok: true, payload: { count: libraries.length, libraries } };
      }
    },
    {
      name: "sketch_save_library",
      description: "Save a reusable shape or wireframe library in Trace+.",
      inputSchema: {
        type: "object",
        properties: { name: { type: "string" }, scope: { type: "string" }, description: { type: "string" }, items: { type: "array" } },
        required: ["name"]
      },
      handler: async (args) => {
        const name = typeof args.name === "string" ? args.name.trim() : "";
        if (!name) return { ok: false, code: -32602, message: "name is required." };
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const rec = {
          id: `lib_${crypto9.randomBytes(6).toString("hex")}`,
          scope: args.scope === "team" || args.scope === "public" ? args.scope : "personal",
          name,
          description: typeof args.description === "string" ? args.description : "",
          items: Array.isArray(args.items) ? args.items : [],
          installsCount: 0,
          createdAt: now,
          updatedAt: now
        };
        storage.set("trace_libraries", rec.id, rec);
        return { ok: true, payload: rec };
      }
    },
    {
      name: "sketch_list_versions",
      description: "List immutable version checkpoints for a Trace+ board.",
      inputSchema: { type: "object", properties: { fileId: { type: "string" } }, required: ["fileId"] },
      handler: async (args) => {
        const fileId = cleanSafeKey(typeof args.fileId === "string" ? args.fileId : "");
        if (!fileId) return { ok: false, code: -32602, message: "fileId is required." };
        const list = storage.get("board_versions", fileId) || [];
        return { ok: true, payload: list.map(({ elements: _e, ...meta }) => meta) };
      }
    },
    {
      name: "sketch_export_board",
      description: "Render Trace+ board elements into SVG.",
      inputSchema: { type: "object", properties: { elements: { type: "array" }, theme: { type: "string" } }, required: ["elements"] },
      handler: async (args) => {
        const elements = Array.isArray(args.elements) ? args.elements : [];
        return { ok: true, payload: { svg: renderTraceElementsToSvg(elements, args.theme === "dark" ? "dark" : "light") } };
      }
    },
    {
      name: "sketch_to_schema_dsl",
      description: "Convert Trace+ elements into Calque Schema architecture DSL.",
      inputSchema: { type: "object", properties: { title: { type: "string" }, elements: { type: "array" } }, required: ["elements"] },
      handler: async (args) => {
        const elements = Array.isArray(args.elements) ? args.elements : [];
        return { ok: true, payload: { dsl: convertElementsToSchemaDsl(typeof args.title === "string" ? args.title : "Trace", elements) } };
      }
    }
  ]
});
var server = service.start();
var shutdown = () => {
  server.close(() => {
    closeAllStorageAdapters();
    process.exit(0);
  });
  setTimeout(() => {
    closeAllStorageAdapters();
    process.exit(0);
  }, 5e3).unref();
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
