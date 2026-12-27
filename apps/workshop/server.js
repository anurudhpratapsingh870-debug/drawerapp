// apps/workshop/server.ts
import crypto9 from "node:crypto";
import path4 from "path";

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

// server/routes/collabCoreRoutes.ts
import crypto7 from "node:crypto";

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

// server/routes/huddleRoutes.ts
import crypto8 from "node:crypto";
function safeStr3(v, maxLen, fallback = "") {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : fallback;
}
function clusterStickiesDeterministically(stickies) {
  const buckets = /* @__PURE__ */ new Map();
  const RULES = [
    ["Performance & Speed", /\b(slow|latency|perf|speed|fast|load|timeout|cache|memory|cpu)\b/i],
    ["Reliability & Bugs", /\b(bug|crash|error|fail|broken|outage|incident|fix|flaky)\b/i],
    ["UX & Design", /\b(ui|ux|design|layout|mobile|color|font|button|onboarding|copy)\b/i],
    ["Process & Collaboration", /\b(meeting|review|retro|sprint|sync|docs|process|owner|handoff)\b/i],
    ["Security & Infra", /\b(auth|oauth|token|security|rbac|deploy|docker|ci|db|postgres|backup)\b/i]
  ];
  for (const s of stickies) {
    const matched = RULES.find(([, re]) => re.test(s.text))?.[0] || "General Ideas";
    const arr = buckets.get(matched) || [];
    arr.push(s.id);
    buckets.set(matched, arr);
  }
  return Array.from(buckets.entries()).map(([theme, stickyIds]) => ({ theme, stickyIds, count: stickyIds.length })).sort((a, b) => b.count - a.count);
}
function summarizeWorkshopStickies(stickies) {
  const decisions = [];
  const risks = [];
  const actionItems = [];
  for (const s of stickies) {
    const t = s.text.trim();
    if (!t) continue;
    if (/\b(decid|agree|ship|adopt|choose|approved)\b/i.test(t)) decisions.push(t);
    else if (/\b(risk|block|concern|worry|debt|fail|outage)\b/i.test(t)) risks.push(t);
    else if (/\b(todo|action|owner|will|should|follow[- ]up|fix|build|add)\b/i.test(t)) actionItems.push(t);
  }
  const summaryMarkdown = [
    `### Huddle Summary (${stickies.length} stickies analyzed)`,
    "",
    `**Decisions (${decisions.length})**`,
    ...decisions.length ? decisions.map((d) => `- ${d}`) : ["- _None tagged yet_"],
    "",
    `**Risks & Blockers (${risks.length})**`,
    ...risks.length ? risks.map((r) => `- ${r}`) : ["- _None identified_"],
    "",
    `**Action Items (${actionItems.length})**`,
    ...actionItems.length ? actionItems.map((a) => `- [ ] ${a}`) : ["- _None extracted yet_"]
  ].join("\n");
  return { decisions, risks, actionItems, summaryMarkdown };
}
function computeVoteTallies(vote) {
  const map = /* @__PURE__ */ new Map();
  for (const b of vote.ballots) {
    map.set(b.targetElementId, (map.get(b.targetElementId) || 0) + b.weight);
  }
  return Array.from(map.entries()).map(([targetElementId, totalVotes]) => ({ targetElementId, totalVotes })).sort((a, b) => b.totalVotes - a.totalVotes);
}
function safeCsvCell(raw) {
  let s = String(raw ?? "").replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
function registerHuddleRoutes(app, deps) {
  const { dataDir: dataDir2, requireAuth } = deps;
  const storage2 = getStorageAdapter({ dataDir: dataDir2 });
  const bus = getRoomBroadcastBus();
  app.get("/api/huddle/sessions/:id", requireAuth("read"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const session = storage2.get("huddle_sessions", id);
    if (!session) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const breakouts = storage2.list("huddle_breakouts").map((r) => r.value).filter((b) => b.sessionId === id);
    const votes = storage2.list("huddle_votes").map((r) => r.value).filter((v) => v.sessionId === id);
    const polls = storage2.list("huddle_polls").map((r) => r.value).filter((p) => p.sessionId === id);
    res.json({ ok: true, session, breakouts, votes, polls });
  });
  app.patch("/api/huddle/sessions/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const existing = storage2.get("huddle_sessions", id);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const status = body.status === "active" || body.status === "paused" || body.status === "ended" ? body.status : existing.status;
    const updated = {
      ...existing,
      title: body.title !== void 0 ? safeStr3(body.title, 160, existing.title) : existing.title,
      status,
      privateMode: typeof body.privateMode === "boolean" ? body.privateMode : existing.privateMode,
      timerSeconds: Number.isFinite(Number(body.timerSeconds)) ? Math.max(0, Math.min(7200, Math.floor(Number(body.timerSeconds)))) : existing.timerSeconds,
      agenda: Array.isArray(body.agenda) ? body.agenda.slice(0, 40) : existing.agenda,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("huddle_sessions", id, updated);
    bus.publish(updated.fileId, { type: "session_updated", session: updated });
    res.json({ ok: true, session: updated });
  });
  app.get("/api/huddle/sessions", requireAuth("read"), (_req, res) => {
    const sessions = storage2.list("huddle_sessions").map((r) => r.value);
    res.json({ ok: true, sessions });
  });
  app.post("/api/huddle/sessions", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const title = safeStr3(body.title, 160) || "Untitled Huddle";
    const fileId = cleanSafeKey(safeStr3(body.fileId, 120) || `ws_${crypto8.randomBytes(4).toString("hex")}`);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `hs_${crypto8.randomBytes(6).toString("hex")}`,
      fileId,
      title,
      templateId: safeStr3(body.templateId, 80) || void 0,
      status: "active",
      privateMode: Boolean(body.privateMode),
      timerSeconds: Math.max(30, Math.min(7200, Number(body.timerSeconds) || 300)),
      timerEndsAt: null,
      agenda: Array.isArray(body.agenda) ? body.agenda.slice(0, 30) : [],
      startedAt: now,
      updatedAt: now
    };
    storage2.set("huddle_sessions", rec.id, rec);
    res.status(201).json({ ok: true, session: rec });
  });
  app.patch("/api/huddle/sessions/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const prev = storage2.get("huddle_sessions", id);
    if (!prev) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = {
      ...prev,
      title: body.title !== void 0 ? safeStr3(body.title, 160, prev.title) : prev.title,
      status: body.status === "paused" || body.status === "ended" ? body.status : prev.status,
      privateMode: typeof body.privateMode === "boolean" ? body.privateMode : prev.privateMode,
      timerSeconds: Number.isFinite(Number(body.timerSeconds)) ? Math.max(0, Number(body.timerSeconds)) : prev.timerSeconds,
      timerEndsAt: body.timerEndsAt === null ? null : typeof body.timerEndsAt === "string" ? body.timerEndsAt : prev.timerEndsAt,
      agenda: Array.isArray(body.agenda) ? body.agenda.slice(0, 30) : prev.agenda,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("huddle_sessions", id, updated);
    bus.publish(updated.fileId, { type: "session_updated", session: updated });
    res.json({ ok: true, session: updated });
  });
  app.post("/api/huddle/sessions/:id/breakouts", requireAuth("read-write"), (req, res) => {
    const sessionId = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage2.get("huddle_sessions", sessionId)) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rec = {
      id: `brk_${crypto8.randomBytes(6).toString("hex")}`,
      sessionId,
      name: safeStr3(body.name, 100) || "Breakout Room",
      targetSceneId: cleanSafeKey(safeStr3(body.targetSceneId, 120) || `brk_scene_${crypto8.randomBytes(4).toString("hex")}`),
      participantIds: Array.isArray(body.participantIds) ? body.participantIds.map((x) => safeStr3(x, 80)).filter(Boolean) : [],
      status: "open",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("huddle_breakouts", rec.id, rec);
    res.status(201).json({ ok: true, breakout: rec });
  });
  app.post("/api/huddle/sessions/:id/votes", requireAuth("read-write"), (req, res) => {
    const sessionId = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage2.get("huddle_sessions", sessionId)) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rec = {
      id: `vote_${crypto8.randomBytes(6).toString("hex")}`,
      sessionId,
      roundNum: Number.isFinite(Number(body.roundNum)) ? Number(body.roundNum) : 1,
      title: safeStr3(body.title, 120) || "Priority Vote",
      maxVotesPerUser: Math.max(1, Math.min(50, Number(body.maxVotesPerUser) || 3)),
      anonymous: body.anonymous !== false,
      status: "open",
      ballots: [],
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("huddle_votes", rec.id, rec);
    res.status(201).json({ ok: true, vote: { ...rec, tallies: [] } });
  });
  app.post("/api/huddle/votes/:vid/ballot", requireAuth("read-write"), (req, res) => {
    const vid = cleanSafeKey(String(req.params.vid || ""), 64);
    const vote = storage2.get("huddle_votes", vid);
    if (!vote) {
      res.status(404).json({ ok: false, error: "Voting round not found." });
      return;
    }
    if (vote.status !== "open") {
      res.status(409).json({ ok: false, error: "Voting round is closed." });
      return;
    }
    const parentSession = storage2.get("huddle_sessions", vote.sessionId);
    if (parentSession && parentSession.status === "ended") {
      res.status(409).json({ ok: false, error: "Session has already ended." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const voterKey = safeStr3(body.voterKey, 80);
    const targetElementId = safeStr3(body.targetElementId, 120);
    if (!voterKey || !targetElementId) {
      res.status(400).json({ ok: false, error: "voterKey and targetElementId are required." });
      return;
    }
    const weight = Math.max(1, Math.min(10, Math.floor(Number(body.weight) || 1)));
    const usedByVoter = vote.ballots.filter((b) => b.voterKey === voterKey).reduce((sum, b) => sum + b.weight, 0);
    if (usedByVoter + weight > vote.maxVotesPerUser) {
      res.status(409).json({
        ok: false,
        error: `Vote limit exceeded (${vote.maxVotesPerUser} max per participant).`
      });
      return;
    }
    const dupIdx = vote.ballots.findIndex((b) => b.voterKey === voterKey && b.targetElementId === targetElementId);
    if (dupIdx >= 0) {
      res.status(409).json({ ok: false, error: "Already voted for this item in this round." });
      return;
    }
    vote.ballots.push({ voterKey, targetElementId, weight });
    storage2.set("huddle_votes", vid, vote);
    res.json({ ok: true, remainingVotes: vote.maxVotesPerUser - (usedByVoter + weight), ballotCount: vote.ballots.length });
  });
  app.post("/api/huddle/votes/:vid/reveal", requireAuth("read-write"), (req, res) => {
    const vid = cleanSafeKey(String(req.params.vid || ""), 64);
    const vote = storage2.get("huddle_votes", vid);
    if (!vote) {
      res.status(404).json({ ok: false, error: "Voting round not found." });
      return;
    }
    vote.status = "revealed";
    storage2.set("huddle_votes", vid, vote);
    res.json({ ok: true, status: "revealed", tallies: computeVoteTallies(vote) });
  });
  app.get("/api/huddle/votes/:vid/export", requireAuth("read"), (req, res) => {
    const vid = cleanSafeKey(String(req.params.vid || ""), 64);
    const vote = storage2.get("huddle_votes", vid);
    if (!vote) {
      res.status(404).json({ ok: false, error: "Voting round not found." });
      return;
    }
    const tallies = computeVoteTallies(vote);
    const csv = [
      "target_element_id,total_votes",
      ...tallies.map((t) => `${safeCsvCell(t.targetElementId)},${t.totalVotes}`)
    ].join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="vote-${vid}.csv"`);
    res.send(csv);
  });
  app.post("/api/huddle/sessions/:id/polls", requireAuth("read-write"), (req, res) => {
    const sessionId = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage2.get("huddle_sessions", sessionId)) {
      res.status(404).json({ ok: false, error: "Session not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const question = safeStr3(body.question, 240);
    const rawOpts = Array.isArray(body.options) ? body.options : [];
    const options = rawOpts.map((o, idx) => ({ id: `opt_${idx + 1}`, label: safeStr3(typeof o === "string" ? o : o?.label, 120) })).filter((o) => o.label);
    if (!question || options.length < 2) {
      res.status(400).json({ ok: false, error: "question and at least 2 options are required." });
      return;
    }
    const rec = {
      id: `poll_${crypto8.randomBytes(6).toString("hex")}`,
      sessionId,
      question,
      options,
      allowMultiple: Boolean(body.allowMultiple),
      anonymous: body.anonymous !== false,
      status: "open",
      responses: [],
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("huddle_polls", rec.id, rec);
    res.status(201).json({ ok: true, poll: rec });
  });
  app.post("/api/huddle/polls/:pid/respond", requireAuth("read-write"), (req, res) => {
    const pid = cleanSafeKey(String(req.params.pid || ""), 64);
    const poll = storage2.get("huddle_polls", pid);
    if (!poll || poll.status !== "open") {
      res.status(404).json({ ok: false, error: "Open poll not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const voterKey = safeStr3(body.voterKey, 80);
    const validIds = new Set(poll.options.map((o) => o.id));
    const optionIds = (Array.isArray(body.optionIds) ? body.optionIds : []).map((x) => safeStr3(x, 40)).filter((id) => validIds.has(id));
    if (!voterKey || optionIds.length === 0) {
      res.status(400).json({ ok: false, error: "voterKey and valid optionIds are required." });
      return;
    }
    const nextIds = poll.allowMultiple ? optionIds : [optionIds[0]];
    poll.responses = [...poll.responses.filter((r) => r.voterKey !== voterKey), { voterKey, optionIds: nextIds }];
    storage2.set("huddle_polls", pid, poll);
    const counts = Object.fromEntries(poll.options.map((o) => [o.id, poll.responses.filter((r) => r.optionIds.includes(o.id)).length]));
    res.json({ ok: true, totalResponses: poll.responses.length, counts });
  });
  app.get("/api/huddle/talktracks", requireAuth("read"), (req, res) => {
    const fileId = safeStr3(req.query.fileId, 120);
    const items = storage2.list("talktracks").map((r) => r.value).filter((t) => !fileId ? true : t.fileId === fileId);
    res.json({ ok: true, talktracks: items });
  });
  app.post("/api/huddle/talktracks", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const fileId = cleanSafeKey(safeStr3(body.fileId, 120));
    const mediaStorageKey = safeStr3(body.mediaStorageKey, 160);
    if (!fileId || !mediaStorageKey) {
      res.status(400).json({ ok: false, error: "fileId and mediaStorageKey are required." });
      return;
    }
    const rec = {
      id: `tt_${crypto8.randomBytes(6).toString("hex")}`,
      fileId,
      title: safeStr3(body.title, 160) || "Board Walkthrough",
      mediaStorageKey,
      mimeType: safeStr3(body.mimeType, 80) || "audio/webm",
      durationSec: Math.max(0, Math.round(Number(body.durationSec) || 0)),
      frameMarkers: Array.isArray(body.frameMarkers) ? body.frameMarkers.slice(0, 60) : [],
      aiSummary: null,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("talktracks", rec.id, rec);
    res.status(201).json({ ok: true, talktrack: rec });
  });
  app.post("/api/huddle/talktracks/:id/transcribe", requireAuth("read-write"), (_req, res) => {
    if (!process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY) {
      res.status(503).json({
        ok: false,
        code: "AI_NOT_CONFIGURED",
        error: "Set GEMINI_API_KEY or OPENAI_API_KEY to transcribe Talktrack audio."
      });
      return;
    }
    res.status(501).json({ ok: false, error: "Wire live transcription worker via configured AI key." });
  });
  app.delete("/api/huddle/talktracks/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage2.delete("talktracks", id)) {
      res.status(404).json({ ok: false, error: "Talktrack not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.post("/api/huddle/ai/cluster", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const stickies = Array.isArray(body.stickies) ? body.stickies : [];
    res.json({ ok: true, provider: "deterministic", clusters: clusterStickiesDeterministically(stickies) });
  });
  app.post("/api/huddle/ai/summarize", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const stickies = Array.isArray(body.stickies) ? body.stickies : [];
    res.json({ ok: true, provider: "deterministic", ...summarizeWorkshopStickies(stickies) });
  });
  app.get("/api/huddle/action-items", requireAuth("read"), (req, res) => {
    const fileId = safeStr3(req.query.fileId, 120);
    const items = storage2.list("action_items").map((r) => r.value).filter((it) => !fileId ? true : it.fileId === fileId);
    res.json({ ok: true, items });
  });
  app.post("/api/huddle/action-items", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const fileId = cleanSafeKey(safeStr3(body.fileId, 120) || "default");
    const title = safeStr3(body.title, 200);
    if (!title) {
      res.status(400).json({ ok: false, error: "Action item title is required." });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const rec = {
      id: `act_${crypto8.randomBytes(6).toString("hex")}`,
      fileId,
      sourceElementId: safeStr3(body.sourceElementId, 120) || void 0,
      title,
      assigneeLabel: safeStr3(body.assigneeLabel, 80) || void 0,
      priority: body.priority === "low" || body.priority === "high" || body.priority === "urgent" ? body.priority : "medium",
      status: "open",
      syncStatus: "local",
      createdAt: now,
      updatedAt: now
    };
    storage2.set("action_items", rec.id, rec);
    res.status(201).json({ ok: true, item: rec });
  });
  app.patch("/api/huddle/action-items/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const item = storage2.get("action_items", id);
    if (!item) {
      res.status(404).json({ ok: false, error: "Action item not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updated = {
      ...item,
      title: body.title !== void 0 ? safeStr3(body.title, 200, item.title) : item.title,
      assigneeLabel: body.assigneeLabel !== void 0 ? safeStr3(body.assigneeLabel, 80) || void 0 : item.assigneeLabel,
      priority: body.priority === "low" || body.priority === "medium" || body.priority === "high" || body.priority === "urgent" ? body.priority : item.priority,
      status: body.status === "open" || body.status === "in_progress" || body.status === "done" ? body.status : item.status,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storage2.set("action_items", id, updated);
    res.json({ ok: true, item: updated });
  });
  app.delete("/api/huddle/action-items/:id", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    if (!storage2.delete("action_items", id)) {
      res.status(404).json({ ok: false, error: "Action item not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.post("/api/huddle/action-items/:id/push", requireAuth("read-write"), (req, res) => {
    const id = cleanSafeKey(String(req.params.id || ""), 64);
    const item = storage2.get("action_items", id);
    if (!item) {
      res.status(404).json({ ok: false, error: "Action item not found." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const provider = safeStr3(body.provider, 20);
    if (provider === "plan") {
      const updated = {
        ...item,
        externalProvider: "plan",
        externalKey: `PLAN-${id.slice(-4).toUpperCase()}`,
        externalUrl: `/app/plan?create=${encodeURIComponent(item.title)}`,
        syncStatus: "synced",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      storage2.set("action_items", id, updated);
      res.json({ ok: true, item: updated });
      return;
    }
    if (provider === "github" && !process.env.GITHUB_APP_TOKEN) {
      res.status(401).json({ ok: false, code: "GITHUB_NOT_CONNECTED", error: "Set GITHUB_APP_TOKEN to push issues to GitHub." });
      return;
    }
    if (provider === "linear" && !process.env.LINEAR_CLIENT_ID) {
      res.status(401).json({ ok: false, code: "LINEAR_NOT_CONNECTED", error: "Configure LINEAR_CLIENT_ID/SECRET to push issues to Linear." });
      return;
    }
    if (provider === "jira" && !process.env.JIRA_CLIENT_ID) {
      res.status(401).json({ ok: false, code: "JIRA_NOT_CONNECTED", error: "Configure JIRA_CLIENT_ID/SECRET to push issues to Jira." });
      return;
    }
    res.status(400).json({ ok: false, error: "Unsupported external provider (use plan, linear, jira, or github)." });
  });
}

// apps/workshop/server.ts
var dataDir = process.env.WORKSHOP_DATA_DIR || path4.resolve(import.meta.dirname, ".data");
var storage = getStorageAdapter({ dataDir });
var service = createCalqueAppServer({
  appId: "workshop",
  port: 3103,
  defaultItemType: "session",
  dataDir,
  staticDistDir: path4.resolve(import.meta.dirname, "..", "..", "dist"),
  registerCustomRoutes: (app, ctx) => {
    registerCollabCoreRoutes(app, { appId: "workshop", dataDir: ctx.dataDir, requireAuth: ctx.requireAuth });
    registerHuddleRoutes(app, { dataDir: ctx.dataDir, requireAuth: ctx.requireAuth });
  },
  extraMcpTools: [
    {
      name: "workshop_create_session",
      description: "Create a facilitation workshop or retro session in Calque Huddle+.",
      inputSchema: {
        type: "object",
        properties: { title: { type: "string" }, template: { type: "string" }, summary: { type: "string" } },
        required: ["title"]
      },
      handler: async (args, ctx) => {
        const title = typeof args.title === "string" ? args.title.trim() : "";
        if (!title) return { ok: false, code: -32602, message: "title is required." };
        const { item } = await ctx.upsertItem({
          itemType: "session",
          title,
          summary: typeof args.summary === "string" ? args.summary : "",
          data: { template: typeof args.template === "string" ? args.template : "sprint-retro" }
        });
        return { ok: true, payload: item };
      }
    },
    {
      name: "huddle_cluster_stickies",
      description: "Cluster Huddle sticky notes semantically by theme.",
      inputSchema: { type: "object", properties: { stickies: { type: "array" } }, required: ["stickies"] },
      handler: async (args) => {
        const stickies = Array.isArray(args.stickies) ? args.stickies : [];
        return { ok: true, payload: { clusters: clusterStickiesDeterministically(stickies) } };
      }
    },
    {
      name: "huddle_extract_action_items",
      description: "Summarize Huddle stickies into decisions, risks, and action items.",
      inputSchema: { type: "object", properties: { stickies: { type: "array" } }, required: ["stickies"] },
      handler: async (args) => {
        const stickies = Array.isArray(args.stickies) ? args.stickies : [];
        return { ok: true, payload: summarizeWorkshopStickies(stickies) };
      }
    },
    {
      name: "huddle_get_vote_results",
      description: "Return ranked tally results for a Huddle voting round.",
      inputSchema: { type: "object", properties: { voteId: { type: "string" } }, required: ["voteId"] },
      handler: async (args) => {
        const vid = typeof args.voteId === "string" ? args.voteId.trim() : "";
        const vote = storage.get("huddle_votes", vid);
        if (!vote) return { ok: false, code: -32004, message: `Vote round not found: ${vid}` };
        return { ok: true, payload: { status: vote.status, tallies: computeVoteTallies(vote) } };
      }
    },
    {
      name: "huddle_list_talktracks",
      description: "List async Talktrack recordings attached to Huddle boards.",
      inputSchema: { type: "object", properties: {} },
      handler: async () => {
        const talktracks = storage.list("talktracks").map((r) => r.value);
        return { ok: true, payload: { count: talktracks.length, talktracks } };
      }
    },
    {
      name: "huddle_push_action_item",
      description: "Create and optionally push a Huddle action item into Calque Plan.",
      inputSchema: { type: "object", properties: { fileId: { type: "string" }, title: { type: "string" } }, required: ["title"] },
      handler: async (args) => {
        const title = typeof args.title === "string" ? args.title.trim() : "";
        if (!title) return { ok: false, code: -32602, message: "title is required." };
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const rec = {
          id: `act_${crypto9.randomBytes(6).toString("hex")}`,
          fileId: typeof args.fileId === "string" ? args.fileId : "default",
          title,
          priority: "medium",
          status: "open",
          externalProvider: "plan",
          externalKey: `PLAN-${crypto9.randomBytes(2).toString("hex").toUpperCase()}`,
          externalUrl: `/app/plan?create=${encodeURIComponent(title)}`,
          syncStatus: "synced",
          createdAt: now,
          updatedAt: now
        };
        storage.set("action_items", rec.id, rec);
        return { ok: true, payload: rec };
      }
    },
    {
      name: "huddle_list_polls",
      description: "List live polls stored for Huddle sessions.",
      inputSchema: { type: "object", properties: {} },
      handler: async () => {
        const polls = storage.list("huddle_polls").map((r) => r.value);
        return { ok: true, payload: { count: polls.length, polls } };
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
