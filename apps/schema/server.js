// apps/schema/server.ts
import crypto6 from "node:crypto";
import path7 from "path";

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
        const ext2 = await options.verifyExternalToken(token).catch(() => ({ ok: false }));
        if (ext2.ok) {
          if (!hasRequiredScope(ext2.scope, minScope)) {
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
function migrateJsonFileToStorage(storage2, namespace, key, legacyFilePath) {
  const existing = storage2.get(namespace, key);
  if (existing !== null) return existing;
  try {
    if (!fs2.existsSync(legacyFilePath)) return null;
    const raw = fs2.readFileSync(legacyFilePath, "utf8");
    const parsed = JSON.parse(raw);
    storage2.set(namespace, key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

// server/routes/schemaPlatformRoutes.ts
import crypto4 from "crypto";
import path4 from "path";

// server/routes/schemaGovernanceRoutes.ts
import path3 from "path";

// src/types/schemaGovernance.ts
var ARCH_RULE_CATEGORY_META = [
  {
    id: "business_fit",
    label: "Business fit",
    shortLabel: "Business",
    description: "Alignment to product goals, ownership clarity, and domain boundaries."
  },
  {
    id: "business_sensitivity",
    label: "Business sensitivity",
    shortLabel: "Sensitivity",
    description: "PII/PCI classification, compliance scope, and data residency rules."
  },
  {
    id: "documentation",
    label: "Documentation",
    shortLabel: "Docs",
    description: "Descriptions, runtime specs, diagrams, legends, and runbook links."
  },
  {
    id: "standards_alignment",
    label: "Standards alignment",
    shortLabel: "Standards",
    description: "Naming conventions, required tags, approved stacks, and API protocols."
  },
  {
    id: "security",
    label: "Security",
    shortLabel: "Security",
    description: "Network isolation, secret hygiene, encryption, and zero-trust ingress."
  },
  {
    id: "availability_recovery",
    label: "Availability and recovery",
    shortLabel: "Resilience",
    description: "Multi-AZ/region standby, queues/DLQs, caching, and SLA targets."
  },
  {
    id: "cost",
    label: "Cost",
    shortLabel: "Cost",
    description: "Right-sizing, idle resource checks, and cross-region egress awareness."
  },
  {
    id: "modernization",
    label: "Modernization",
    shortLabel: "Modernization",
    description: "Deprecation tracking, supported DB/runtime versions, and tech debt."
  }
];

// src/utils/schemaGovernanceEngine.ts
var TRACKED_MODEL_DIFF_FIELDS = [
  "name",
  "kind",
  "systemGroup",
  "description",
  "owner",
  "capability",
  "criticality",
  "lifecycle",
  "environment",
  "region",
  "vpcName",
  "subnetTier",
  "database",
  "runtime",
  "slaTarget",
  "source",
  "sourceRef"
];
function slugifyModelKey(raw) {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
  return cleaned || "resource";
}
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function stringifyField(val) {
  if (val === null || val === void 0) return "";
  if (Array.isArray(val)) return val.join(", ");
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}
function computeModelFieldDiff(before, after) {
  const diffs = [];
  for (const field of TRACKED_MODEL_DIFF_FIELDS) {
    const bVal = stringifyField(before[field]);
    const aVal = stringifyField(after[field]);
    if (bVal !== aVal) {
      diffs.push({ field, before: bVal || "\u2014", after: aVal || "\u2014" });
    }
  }
  const bTags = (before.tags || []).slice().sort().join(", ");
  const aTags = (after.tags || []).slice().sort().join(", ");
  if (bTags !== aTags) {
    diffs.push({ field: "tags", before: bTags || "\u2014", after: aTags || "\u2014" });
  }
  const bConn = (before.connections || []).map((c) => `${c.verb}:${c.targetModelKey}`).sort().join(", ");
  const aConn = (after.connections || []).map((c) => `${c.verb}:${c.targetModelKey}`).sort().join(", ");
  if (bConn !== aConn) {
    diffs.push({ field: "connections", before: bConn || "\u2014", after: aConn || "\u2014" });
  }
  return diffs;
}
function buildStarterGovernanceRules() {
  const ts = nowIso();
  return [
    {
      id: "rule_biz_001",
      code: "BIZ-001",
      title: "Tier-1 services declare an explicit owner",
      description: "Every Tier-1 system must have a named owner (never Unassigned) for incident escalation.",
      category: "business_fit",
      severity: "must_fix",
      checkKind: "programmatic",
      predicateKind: "require_owner",
      scopeTags: ["tier-1"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_sen_004",
      code: "SEN-004",
      title: "Sensitive datastores declare classification tags",
      description: "Databases, caches, and storage buckets should carry classification tags (e.g. pci, pii, internal).",
      category: "business_sensitivity",
      severity: "optional",
      checkKind: "both",
      predicateKind: "require_tags",
      scopeTags: ["data"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_doc_003",
      code: "DOC-003",
      title: "Services document runtime and purpose",
      description: "Every compute or data component must declare its runtime/database and a short description.",
      category: "documentation",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_description",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_std_002",
      code: "STD-002",
      title: "Kebab-case resource naming & tags",
      description: "Canonical model keys must match kebab-case (`^[a-z0-9]+(-[a-z0-9]+)*$`) for IaC parity.",
      category: "standards_alignment",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_naming_pattern",
      predicatePattern: "^[a-z0-9]+(-[a-z0-9]+)*$",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_std_005",
      code: "STD-005",
      title: "Connectors declare transport protocols",
      description: "All system connections must declare a transport protocol such as HTTPS, gRPC, SQL, or Kafka.",
      category: "standards_alignment",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_protocol_labels",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_sec_007",
      code: "SEC-007",
      title: "Datastores isolated in private data subnets",
      description: "Production datastores and caches must not sit in edge/public subnets without network isolation.",
      category: "security",
      severity: "must_fix",
      checkKind: "programmatic",
      predicateKind: "require_private_subnet_for_data",
      scopeTags: ["production", "data"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_sec_012",
      code: "SEC-012",
      title: "No hardcoded credentials in architecture metadata",
      description: "Block connection strings, API keys, or tokens embedded in labels, descriptions, or notes.",
      category: "security",
      severity: "must_fix",
      checkKind: "programmatic",
      predicateKind: "require_no_secrets",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_arr_014",
      code: "ARR-014",
      title: "Async queue-based load leveling & DLQ",
      description: "Multi-service production architectures should buffer spikes using an event bus, queue, or cache.",
      category: "availability_recovery",
      severity: "optional",
      checkKind: "both",
      predicateKind: "require_async_queue_or_dlq",
      scopeTags: ["production"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_arr_018",
      code: "ARR-018",
      title: "Tier-1 workloads declare SLA targets",
      description: "Tier-1 systems require an explicit availability or latency SLA (e.g. 99.95% / p95 < 120ms).",
      category: "availability_recovery",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_sla",
      scopeTags: ["tier-1"],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_cst_002",
      code: "CST-002",
      title: "No orphan or disconnected workloads",
      description: "Flag idle or unlinked compute/data nodes to prevent wasted spend and stale architecture drift.",
      category: "cost",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_no_orphans",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    },
    {
      id: "rule_mod_003",
      code: "MOD-003",
      title: "Avoid dependencies on deprecated services",
      description: "No active service should depend on a component marked deprecated or retired.",
      category: "modernization",
      severity: "optional",
      checkKind: "programmatic",
      predicateKind: "require_non_deprecated_deps",
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts
    }
  ];
}
var SECRET_REGEX = /(postgres(?:ql)?:\/\/[^\s:]+:[^\s@]+@|mongodb(?:\+srv)?:\/\/[^\s:]+:[^\s@]+@|sk_(?:live|test)_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|(?:password|api_key|secret)\s*=\s*["']?[^\s"']{6,})/i;
function computeReviewCategorySummary(findings, aiRan = false) {
  return ARCH_RULE_CATEGORY_META.map((cat) => {
    const matching = findings.filter((f) => f.category === cat.id && !f.resolved);
    return {
      category: cat.id,
      label: cat.label,
      mustFixCount: matching.filter((f) => f.severity === "must_fix").length,
      optionalCount: matching.filter((f) => f.severity === "optional").length,
      programmaticRan: true,
      aiRan: aiRan || matching.some((f) => f.checkMode === "ai")
    };
  });
}
function evaluateGovernanceRules(models, rules) {
  const findings = [];
  const inboundCount = /* @__PURE__ */ new Map();
  for (const m of models) {
    for (const c of m.connections) {
      inboundCount.set(c.targetModelKey, (inboundCount.get(c.targetModelKey) || 0) + 1);
    }
  }
  const modelByKey = /* @__PURE__ */ new Map();
  for (const m of models) modelByKey.set(m.key, m);
  for (const rule of rules) {
    if (!rule.enabled || rule.checkKind === "ai" || rule.predicateKind === "custom_ai") {
      continue;
    }
    switch (rule.predicateKind) {
      case "require_owner": {
        const missing = models.filter(
          (m) => m.criticality === "Tier 1" && (!(m.owner || "").trim() || (m.owner || "").trim().toLowerCase() === "unassigned")
        );
        if (missing.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${missing.length} Tier-1 resource${missing.length === 1 ? "" : "s"} missing an owner`,
            detail: `Assign an accountable owner to: ${missing.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: missing.map((m) => m.key),
            suggestedFix: "Set an owner name in the Record Inspector or bulk-assign inside Models."
          });
        }
        break;
      }
      case "require_sla": {
        const missing = models.filter(
          (m) => m.criticality === "Tier 1" && !(m.slaTarget || "").trim()
        );
        if (missing.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${missing.length} Tier-1 workload${missing.length === 1 ? "" : "s"} missing SLA target`,
            detail: `Define availability/latency targets for: ${missing.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: missing.map((m) => m.key),
            suggestedFix: 'Add an SLA target such as "99.95% \xB7 p95 < 120ms" to each Tier-1 record.'
          });
        }
        break;
      }
      case "require_description":
      case "require_runtime_spec": {
        const missing = models.filter(
          (m) => m.kind !== "Boundary" && m.kind !== "ERD Table" && (!(m.description || "").trim() || !(m.runtime || "").trim() && !(m.database || "").trim())
        );
        if (missing.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${missing.length} resource${missing.length === 1 ? "" : "s"} missing runtime or description`,
            detail: `Complete documentation fields on: ${missing.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: missing.map((m) => m.key),
            suggestedFix: "Document each service purpose and runtime/engine version in the Record Inspector."
          });
        }
        break;
      }
      case "require_tags": {
        const untagged = models.filter(
          (m) => (m.kind === "Datastore" || m.kind === "Cache" || m.kind === "Storage") && m.tags.length === 0
        );
        if (untagged.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${untagged.length} data resource${untagged.length === 1 ? "" : "s"} untagged`,
            detail: `Add sensitivity/domain tags (e.g. pci, pii, internal) to: ${untagged.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: untagged.map((m) => m.key),
            suggestedFix: "Tag every datastore with its data classification level."
          });
        }
        break;
      }
      case "require_naming_pattern": {
        let rx = /^[a-z0-9]+(-[a-z0-9]+)*$/;
        if (rule.predicatePattern) {
          try {
            rx = new RegExp(rule.predicatePattern);
          } catch {
            rx = /^[a-z0-9]+(-[a-z0-9]+)*$/;
          }
        }
        const invalid = models.filter((m) => !rx.test(m.key));
        if (invalid.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${invalid.length} resource key${invalid.length === 1 ? "" : "s"} violate naming standard`,
            detail: `Expected pattern ${rx.source}: ${invalid.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: invalid.map((m) => m.key),
            suggestedFix: "Rename keys to lowercase kebab-case to match IaC and CMDB conventions."
          });
        }
        break;
      }
      case "require_private_subnet_for_data":
      case "require_boundary_for_datastores": {
        const exposed = models.filter(
          (m) => (m.kind === "Datastore" || m.kind === "Cache") && (m.subnetTier === "edge" || m.subnetTier === "public")
        );
        if (exposed.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${exposed.length} datastore${exposed.length === 1 ? "" : "s"} in public/edge subnet`,
            detail: `Move into private data or isolated subnet: ${exposed.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: exposed.map((m) => m.key),
            suggestedFix: 'Change subnet tier to "data" or "isolated" and restrict ingress rules.'
          });
        }
        break;
      }
      case "require_protocol_labels": {
        const unlabeled = [];
        for (const m of models) {
          for (const c of m.connections) {
            if (!c.protocol?.trim() && !c.label?.trim()) {
              unlabeled.push(m.key);
              break;
            }
          }
        }
        if (unlabeled.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${unlabeled.length} service${unlabeled.length === 1 ? "" : "s"} with unlabeled connection protocols`,
            detail: `Specify transport protocol (HTTPS, gRPC, SQL, Kafka) on outgoing links from: ${unlabeled.slice(0, 4).join(", ")}.`,
            affectedModelKeys: unlabeled,
            suggestedFix: "Label every connection with its protocol and direction."
          });
        }
        break;
      }
      case "require_no_orphans": {
        const nonBoundary = models.filter((m) => m.kind !== "Boundary" && m.kind !== "ERD Table");
        if (nonBoundary.length > 1) {
          const orphans = nonBoundary.filter(
            (m) => m.connections.length === 0 && (inboundCount.get(m.key) || 0) === 0
          );
          if (orphans.length > 0) {
            findings.push({
              id: `find_${rule.code}`,
              ruleCode: rule.code,
              category: rule.category,
              severity: rule.severity,
              checkMode: "programmatic",
              title: `${orphans.length} disconnected resource${orphans.length === 1 ? "" : "s"}`,
              detail: `No inbound or outbound links found on: ${orphans.slice(0, 4).map((m) => m.key).join(", ")}.`,
              affectedModelKeys: orphans.map((m) => m.key),
              suggestedFix: "Connect active workloads or mark unused resources as retired to save cost."
            });
          }
        }
        break;
      }
      case "require_no_secrets": {
        const leaky = models.filter(
          (m) => SECRET_REGEX.test(
            `${m.name} ${m.description} ${m.runtime} ${m.database} ${JSON.stringify(m.customFields)}`
          )
        );
        if (leaky.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: "must_fix",
            checkMode: "programmatic",
            title: `Potential credential detected in ${leaky.length} record${leaky.length === 1 ? "" : "s"}`,
            detail: `Scrub sensitive values from: ${leaky.slice(0, 4).map((m) => m.key).join(", ")}.`,
            affectedModelKeys: leaky.map((m) => m.key),
            suggestedFix: "Replace literal secrets with secret-manager key references immediately."
          });
        }
        break;
      }
      case "require_async_queue_or_dlq": {
        const services = models.filter((m) => m.kind === "Service");
        const hasAsync = models.some((m) => m.kind === "Event Bus" || m.kind === "Cache");
        if (services.length >= 2 && !hasAsync) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: "No queue, event bus, or cache tier for load leveling",
            detail: `${services.length} services communicate without an async buffer or dead-letter queue.`,
            affectedModelKeys: services.slice(0, 4).map((m) => m.key),
            suggestedFix: "Add an Event Bus / Queue with a dead-letter queue (DLQ) for async resilience."
          });
        }
        break;
      }
      case "require_non_deprecated_deps": {
        const flagged = [];
        for (const m of models) {
          if (m.lifecycle === "deprecated" || m.lifecycle === "retired") continue;
          const hitsDeprecated = m.connections.some((c) => {
            const target = modelByKey.get(c.targetModelKey);
            return target && (target.lifecycle === "deprecated" || target.lifecycle === "retired");
          });
          if (hitsDeprecated) flagged.push(m.key);
        }
        if (flagged.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: "programmatic",
            title: `${flagged.length} active service${flagged.length === 1 ? "" : "s"} depend on deprecated assets`,
            detail: `Plan migration path for: ${flagged.slice(0, 4).join(", ")}.`,
            affectedModelKeys: flagged,
            suggestedFix: "Redirect connections to supported replacement services before decommission."
          });
        }
        break;
      }
    }
  }
  return findings;
}
function computeProposalBomDelta(baselineModels, targetModels) {
  const baseByKey = /* @__PURE__ */ new Map();
  for (const m of baselineModels) baseByKey.set(m.key, m);
  const targetByKey = /* @__PURE__ */ new Map();
  for (const m of targetModels) targetByKey.set(m.key, m);
  const delta = [];
  for (const target of targetModels) {
    const base = baseByKey.get(target.key);
    if (!base) {
      delta.push({
        id: `bom_add_${target.key}`,
        modelKey: target.key,
        name: target.name,
        kind: target.kind,
        resourceType: target.database || target.runtime || target.kind,
        change: "added",
        detail: `New ${target.kind} in ${target.region}/${target.vpcName}`,
        owner: target.owner,
        afterSnapshot: target
      });
    } else {
      const diffs = computeModelFieldDiff(base, target);
      if (diffs.length > 0) {
        delta.push({
          id: `bom_mod_${target.key}`,
          modelKey: target.key,
          name: target.name,
          kind: target.kind,
          resourceType: target.database || target.runtime || target.kind,
          change: "modified",
          detail: diffs.slice(0, 3).map((d) => `${d.field}: ${d.before} \u2192 ${d.after}`).join("; "),
          owner: target.owner,
          beforeSnapshot: base,
          afterSnapshot: target
        });
      }
    }
  }
  for (const base of baselineModels) {
    if (!targetByKey.has(base.key)) {
      delta.push({
        id: `bom_rem_${base.key}`,
        modelKey: base.key,
        name: base.name,
        kind: base.kind,
        resourceType: base.database || base.runtime || base.kind,
        change: "removed",
        detail: `Removed from target state`,
        owner: base.owner,
        beforeSnapshot: base
      });
    }
  }
  return delta;
}
function parseSchemaImportToModels(rawText, format, sourceLabel) {
  const text = rawText.trim();
  const warnings = [];
  const records = [];
  const ts = nowIso();
  if (!text) {
    return { records: [], warnings: ["Paste or upload schema content before generating a diff preview."] };
  }
  if (format === "sql") {
    const createRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"]?[\w]+[`"]?\.)?[`"]?([\w]+)[`"]?\s*\(([\s\S]*?)\)\s*;/gi;
    let match;
    while ((match = createRegex.exec(text)) !== null) {
      const tableName = match[1];
      const body = match[2] || "";
      const fkRegex = /REFERENCES\s+(?:[`"]?[\w]+[`"]?\.)?[`"]?([\w]+)[`"]?/gi;
      const conns = [];
      let fk;
      while ((fk = fkRegex.exec(body)) !== null) {
        const targetKey = slugifyModelKey(fk[1]);
        conns.push({
          id: `fk_${slugifyModelKey(tableName)}_${targetKey}`,
          verb: "reads_from",
          targetModelKey: targetKey,
          protocol: "FK"
        });
      }
      const cols = body.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("--") && !/^(PRIMARY|UNIQUE|FOREIGN|CONSTRAINT|CHECK|KEY|INDEX)/i.test(l));
      const key = slugifyModelKey(tableName);
      records.push({
        key,
        name: tableName,
        kind: "ERD Table",
        systemGroup: sourceLabel || "Database Schema",
        description: `SQL table with ${cols.length} column(s)`,
        owner: "Unassigned",
        criticality: "Tier 1",
        lifecycle: "active",
        environment: "production",
        region: "us-east-1",
        vpcName: "data-vpc",
        subnetTier: "data",
        database: "SQL",
        runtime: "",
        tags: ["sql-import"],
        source: "sql",
        sourceRef: sourceLabel || "schema.sql",
        lastSyncedAt: ts,
        connections: conns,
        customFields: { columns: String(cols.length) }
      });
    }
    if (records.length === 0) warnings.push("No `CREATE TABLE ... (...);` statements were found.");
  } else if (format === "prisma") {
    const modelRegex = /model\s+([\w]+)\s*\{([\s\S]*?)\}/g;
    let match;
    while ((match = modelRegex.exec(text)) !== null) {
      const modelName = match[1];
      const body = match[2] || "";
      const lines = body.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//") && !l.startsWith("@@"));
      const conns = [];
      for (const line of lines) {
        if (line.includes("@relation")) {
          const tokens = line.split(/\s+/);
          const typeName = (tokens[1] || "").replace(/[?[\]]/g, "");
          if (typeName) {
            conns.push({
              id: `rel_${slugifyModelKey(modelName)}_${slugifyModelKey(typeName)}`,
              verb: "reads_from",
              targetModelKey: slugifyModelKey(typeName),
              protocol: "Prisma Relation"
            });
          }
        }
      }
      records.push({
        key: slugifyModelKey(modelName),
        name: modelName,
        kind: "ERD Table",
        systemGroup: sourceLabel || "Prisma Schema",
        description: `Prisma model with ${lines.length} field(s)`,
        owner: "Unassigned",
        criticality: "Tier 1",
        lifecycle: "active",
        environment: "production",
        region: "us-east-1",
        vpcName: "data-vpc",
        subnetTier: "data",
        database: "Prisma / PostgreSQL",
        runtime: "",
        tags: ["prisma-import"],
        source: "prisma",
        sourceRef: sourceLabel || "schema.prisma",
        lastSyncedAt: ts,
        connections: conns,
        customFields: { fields: String(lines.length) }
      });
    }
    if (records.length === 0) warnings.push("No `model Name { ... }` blocks found in Prisma input.");
  } else if (format === "terraform") {
    if (text.startsWith("{")) {
      try {
        const parsed = JSON.parse(text);
        const resList = parsed.resources || parsed.values?.root_module?.resources || [];
        for (const res of resList) {
          const rType = res.type || "resource";
          const rName = res.name || rType;
          records.push(mapTerraformResourceToModel(rType, rName, sourceLabel || "terraform.tfstate", ts));
        }
      } catch {
        warnings.push("Could not parse Terraform JSON state file.");
      }
    } else {
      const tfRegex = /resource\s+"([^"]+)"\s+"([^"]+)"\s*\{/g;
      let match;
      while ((match = tfRegex.exec(text)) !== null) {
        records.push(mapTerraformResourceToModel(match[1], match[2], sourceLabel || "main.tf", ts));
      }
    }
    if (records.length === 0 && warnings.length === 0) {
      warnings.push('No Terraform `resource "type" "name" {` blocks found.');
    }
  } else if (format === "openapi") {
    try {
      const doc = JSON.parse(text);
      const apiTitle = doc.info?.title || sourceLabel || "OpenAPI Service";
      const apiKey = slugifyModelKey(apiTitle);
      const tagGroups = /* @__PURE__ */ new Set();
      const paths = doc.paths || {};
      for (const ops of Object.values(paths)) {
        for (const op of Object.values(ops || {})) {
          if (Array.isArray(op?.tags)) op.tags.forEach((t) => tagGroups.add(t));
        }
      }
      records.push({
        key: apiKey,
        name: apiTitle,
        kind: "Gateway",
        systemGroup: apiTitle,
        description: doc.info?.description || `OpenAPI ${doc.info?.version || "3.x"} specification`,
        owner: "Unassigned",
        criticality: "Tier 1",
        lifecycle: "active",
        environment: "production",
        region: "us-east-1",
        vpcName: "primary-vpc",
        subnetTier: "edge",
        runtime: `OpenAPI ${doc.info?.version || "3.0"}`,
        database: "",
        tags: ["openapi"],
        source: "openapi",
        sourceRef: sourceLabel || "openapi.json",
        lastSyncedAt: ts,
        connections: Array.from(tagGroups).map((t) => ({
          id: `oa_${apiKey}_${slugifyModelKey(t)}`,
          verb: "posts_to",
          targetModelKey: slugifyModelKey(t),
          protocol: "HTTPS"
        }))
      });
      for (const tag of tagGroups) {
        records.push({
          key: slugifyModelKey(tag),
          name: `${tag} Service`,
          kind: "Service",
          systemGroup: apiTitle,
          description: `API domain group from ${apiTitle}`,
          owner: "Unassigned",
          criticality: "Tier 2",
          lifecycle: "active",
          environment: "production",
          region: "us-east-1",
          vpcName: "primary-vpc",
          subnetTier: "app",
          runtime: "REST API",
          database: "",
          tags: ["openapi", slugifyModelKey(tag)],
          source: "openapi",
          sourceRef: sourceLabel || "openapi.json",
          lastSyncedAt: ts,
          connections: []
        });
      }
    } catch {
      const titleMatch = text.match(/^\s*title:\s*(.+)$/m);
      const pathMatches = Array.from(text.matchAll(/^\s*(\/[a-zA-Z0-9_/{}/-]+):\s*$/gm));
      if (titleMatch || pathMatches.length > 0) {
        const apiTitle = titleMatch ? titleMatch[1].trim().replace(/^["']|["']$/g, "") : sourceLabel || "OpenAPI Service";
        records.push({
          key: slugifyModelKey(apiTitle),
          name: apiTitle,
          kind: "Gateway",
          systemGroup: apiTitle,
          description: `Parsed ${pathMatches.length} OpenAPI path(s)`,
          owner: "Unassigned",
          criticality: "Tier 1",
          lifecycle: "active",
          environment: "production",
          region: "us-east-1",
          vpcName: "primary-vpc",
          subnetTier: "edge",
          runtime: "OpenAPI YAML",
          database: "",
          tags: ["openapi"],
          source: "openapi",
          sourceRef: sourceLabel || "openapi.yaml",
          lastSyncedAt: ts,
          connections: []
        });
      } else {
        warnings.push("Could not parse OpenAPI JSON/YAML input.");
      }
    }
  } else if (format === "csv") {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      warnings.push("CSV needs a header row and at least one resource row.");
    } else {
      const splitCsv = (row) => row.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const headers = splitCsv(lines[0]).map((h) => h.toLowerCase());
      const col = (row, ...names) => {
        const idx = headers.findIndex((h) => names.some((n) => h.includes(n)));
        return idx >= 0 ? row[idx] || "" : "";
      };
      for (const line of lines.slice(1)) {
        const vals = splitCsv(line);
        const name = col(vals, "name", "service", "resource", "ci");
        if (!name) continue;
        const rawKind = col(vals, "kind", "type", "class").toLowerCase();
        const kind = rawKind.includes("db") || rawKind.includes("data") ? "Datastore" : rawKind.includes("cache") || rawKind.includes("redis") ? "Cache" : rawKind.includes("queue") || rawKind.includes("bus") ? "Event Bus" : rawKind.includes("gate") || rawKind.includes("lb") ? "Gateway" : rawKind.includes("vpc") || rawKind.includes("net") ? "Boundary" : "Service";
        records.push({
          key: slugifyModelKey(col(vals, "key", "id") || name),
          name,
          kind,
          systemGroup: col(vals, "system", "group", "domain") || "Imported CMDB",
          description: col(vals, "desc", "notes"),
          owner: col(vals, "owner", "team") || "Unassigned",
          criticality: col(vals, "tier", "crit").includes("1") ? "Tier 1" : "Tier 2",
          lifecycle: col(vals, "life", "status").toLowerCase().includes("depre") ? "deprecated" : col(vals, "life", "status").toLowerCase().includes("stag") ? "staging" : "active",
          region: col(vals, "region") || "us-east-1",
          vpcName: col(vals, "vpc", "network") || "primary-vpc",
          subnetTier: kind === "Datastore" || kind === "Cache" ? "data" : "app",
          database: kind === "Datastore" || kind === "Cache" ? col(vals, "db", "engine", "tech") : "",
          runtime: kind !== "Datastore" && kind !== "Cache" ? col(vals, "runtime", "tech") : "",
          slaTarget: col(vals, "sla"),
          tags: col(vals, "tag").split(/[;|]/).map((t) => t.trim()).filter(Boolean),
          source: "csv",
          sourceRef: sourceLabel || "cmdb.csv",
          lastSyncedAt: ts,
          connections: []
        });
      }
    }
  } else if (format === "json") {
    try {
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.models) ? parsed.models : [];
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const name = String(item.name || item.key || "").trim();
        if (!name) continue;
        records.push({
          key: slugifyModelKey(String(item.key || name)),
          name,
          kind: item.kind || "Service",
          systemGroup: String(item.systemGroup || item.system || "Imported CMDB"),
          description: String(item.description || ""),
          owner: String(item.owner || "Unassigned"),
          criticality: item.criticality || "Tier 2",
          lifecycle: item.lifecycle || "active",
          region: String(item.region || "us-east-1"),
          vpcName: String(item.vpcName || "primary-vpc"),
          subnetTier: item.subnetTier || "app",
          database: String(item.database || ""),
          runtime: String(item.runtime || ""),
          slaTarget: String(item.slaTarget || ""),
          tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
          source: "servicenow",
          sourceRef: sourceLabel || "cmdb.json",
          lastSyncedAt: ts,
          connections: Array.isArray(item.connections) ? item.connections : []
        });
      }
    } catch {
      warnings.push("Invalid JSON payload.");
    }
  }
  return { records, warnings };
}
function mapTerraformResourceToModel(rType, rName, sourceRef, ts) {
  const lower = rType.toLowerCase();
  const kind = lower.includes("db_") || lower.includes("rds") || lower.includes("sql_database") || lower.includes("dynamodb") ? "Datastore" : lower.includes("redis") || lower.includes("elasticache") || lower.includes("memcache") ? "Cache" : lower.includes("sqs") || lower.includes("sns") || lower.includes("kafka") || lower.includes("pubsub") || lower.includes("servicebus") ? "Event Bus" : lower.includes("lb") || lower.includes("gateway") || lower.includes("cloudfront") || lower.includes("route53") ? "Gateway" : lower.includes("vpc") || lower.includes("subnet") || lower.includes("vnet") ? "Boundary" : lower.includes("s3") || lower.includes("storage") || lower.includes("bucket") ? "Storage" : "Service";
  return {
    key: slugifyModelKey(rName),
    name: rName,
    kind,
    systemGroup: "Terraform Infrastructure",
    description: `Terraform resource (${rType})`,
    owner: "Unassigned",
    criticality: kind === "Datastore" || kind === "Gateway" ? "Tier 1" : "Tier 2",
    lifecycle: "active",
    environment: "production",
    region: lower.includes("azurerm") ? "eastus" : "us-east-1",
    vpcName: kind === "Boundary" ? rName : "primary-vpc",
    subnetTier: kind === "Datastore" || kind === "Cache" ? "data" : kind === "Gateway" ? "edge" : kind === "Boundary" ? "none" : "app",
    database: kind === "Datastore" || kind === "Cache" ? rType : "",
    runtime: kind !== "Datastore" && kind !== "Cache" ? rType : "",
    tags: ["terraform"],
    source: "terraform",
    sourceRef,
    lastSyncedAt: ts,
    connections: []
  };
}
function computeImportDiffPreview(existingModels, incomingRecords, format, sourceLabel, warnings = []) {
  const existingByKey = new Map(existingModels.map((m) => [m.key, m]));
  const items = [];
  let newCount = 0;
  let changedCount = 0;
  let unchangedCount = 0;
  for (const rec of incomingRecords) {
    const key = slugifyModelKey(rec.key || rec.name || "resource");
    const prev = existingByKey.get(key);
    if (!prev) {
      newCount += 1;
      items.push({
        key,
        name: rec.name || key,
        change: "new",
        record: { ...rec, key },
        fieldDiffs: []
      });
    } else {
      const merged = { ...prev, ...rec, key };
      const diffs = computeModelFieldDiff(prev, merged).filter((d) => d.field !== "sourceRef");
      if (diffs.length > 0) {
        changedCount += 1;
        items.push({
          key,
          name: rec.name || prev.name,
          change: "changed",
          record: { ...rec, key },
          fieldDiffs: diffs
        });
      } else {
        unchangedCount += 1;
        items.push({
          key,
          name: prev.name,
          change: "unchanged",
          record: { ...rec, key },
          fieldDiffs: []
        });
      }
    }
  }
  return {
    format,
    sourceLabel,
    items,
    counts: { newCount, changedCount, unchangedCount, removedCount: 0 },
    warnings
  };
}

// server/routes/schemaGovernanceRoutes.ts
var VALID_CATEGORIES = new Set(
  ARCH_RULE_CATEGORY_META.map((c) => c.id)
);
function resolveGovernanceFile(dataDir2) {
  const root = path3.resolve(dataDir2);
  const target = path3.resolve(root, "schema-governance.json");
  if (!target.startsWith(root + path3.sep)) {
    throw new Error("Invalid governance store path.");
  }
  return target;
}
async function loadServerSchemaGovernance(dataDir2) {
  const storage2 = getStorageAdapter({ dataDir: dataDir2 });
  const legacyPath = resolveGovernanceFile(dataDir2);
  const parsed = migrateJsonFileToStorage(storage2, "schema", "governance", legacyPath) || storage2.get("schema", "governance");
  if (!parsed) {
    return {
      models: [],
      rules: [],
      proposals: [],
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  return {
    models: Array.isArray(parsed.models) ? parsed.models : [],
    rules: Array.isArray(parsed.rules) ? parsed.rules : [],
    proposals: Array.isArray(parsed.proposals) ? parsed.proposals : [],
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : (/* @__PURE__ */ new Date()).toISOString()
  };
}
async function saveServerSchemaGovernance(dataDir2, state) {
  const storage2 = getStorageAdapter({ dataDir: dataDir2 });
  const payload = {
    models: state.models.slice(0, 500),
    rules: state.rules.slice(0, 200),
    proposals: state.proposals.slice(0, 120),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  storage2.set("schema", "governance", payload);
}
var SCHEMA_GOVERNANCE_MCP_TOOLS = [
  {
    name: "list_models",
    description: "List canonical IT architecture model records from the Schema CMDB.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string" },
        region: { type: "string" }
      }
    }
  },
  {
    name: "get_model",
    description: "Retrieve a single canonical architecture model record by key.",
    inputSchema: {
      type: "object",
      properties: { key: { type: "string" } },
      required: ["key"]
    }
  },
  {
    name: "upsert_model",
    description: "Create or update a canonical architecture model record (read-write scope).",
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string" },
        name: { type: "string" },
        kind: { type: "string" },
        owner: { type: "string" },
        description: { type: "string" },
        region: { type: "string" },
        vpcName: { type: "string" },
        subnetTier: { type: "string" },
        runtime: { type: "string" },
        database: { type: "string" }
      },
      required: ["name"]
    }
  },
  {
    name: "list_rules",
    description: "List active architecture governance rules across all 8 review categories.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "list_proposals",
    description: "List architecture change proposals and their review status.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "draft_proposal",
    description: "Create a draft architecture proposal record with BOM delta computation.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        summary: { type: "string" },
        planMarkdown: { type: "string" },
        appliedRuleCodes: { type: "array", items: { type: "string" } }
      },
      required: ["title"]
    }
  },
  {
    name: "get_bill_of_materials",
    description: "Get diff-aware Bill of Materials (added/modified/removed) for a proposal.",
    inputSchema: {
      type: "object",
      properties: { proposalId: { type: "string" } },
      required: ["proposalId"]
    }
  },
  {
    name: "run_review_agent",
    description: "Execute deterministic governance review rules against current or proposal models.",
    inputSchema: {
      type: "object",
      properties: { proposalId: { type: "string" } }
    }
  }
];

// src/utils/architectDslEngine.ts
var ICON_ALIAS_MAP = {
  "aws-api-gateway": "gateway",
  "gcp-api-gateway": "gateway",
  "azure-api-management": "gateway",
  gateway: "gateway",
  "api-gateway": "gateway",
  envoy: "gateway",
  "aws-alb": "balancer",
  "aws-elb": "balancer",
  "aws-nlb": "balancer",
  "load-balancer": "balancer",
  balancer: "balancer",
  cdn: "cdn",
  cloudfront: "cdn",
  cloudflare: "cdn",
  "aws-cloudfront": "cdn",
  "aws-ec2": "service",
  "aws-ecs": "service",
  "aws-fargate": "service",
  "gcp-cloud-run": "service",
  "aws-eks": "k8s",
  "gcp-gke": "k8s",
  "azure-aks": "k8s",
  k8s: "k8s",
  kubernetes: "k8s",
  docker: "docker",
  container: "docker",
  service: "service",
  server: "service",
  compute: "service",
  "aws-lambda": "lambda",
  "gcp-functions": "lambda",
  "azure-functions": "lambda",
  lambda: "lambda",
  serverless: "lambda",
  "aws-rds": "database",
  "aws-aurora": "database",
  "aws-dynamodb": "database",
  "gcp-cloud-sql": "database",
  postgres: "postgres",
  postgresql: "postgres",
  mysql: "database",
  sqlite: "database",
  mongodb: "database",
  database: "database",
  db: "database",
  "aws-elasticache": "redis",
  redis: "redis",
  cache: "cache",
  memcached: "cache",
  "aws-sqs": "queue",
  "aws-sns": "queue",
  "aws-eventbridge": "queue",
  "aws-kinesis": "kafka",
  kafka: "kafka",
  redpanda: "kafka",
  pubsub: "queue",
  rabbitmq: "queue",
  queue: "queue",
  "aws-s3": "storage",
  "gcp-storage": "storage",
  "azure-blob": "storage",
  s3: "storage",
  storage: "storage",
  bucket: "storage",
  "aws-cognito": "auth",
  auth0: "auth",
  okta: "auth",
  auth: "auth",
  iam: "auth",
  lock: "lock",
  vault: "lock",
  kms: "lock",
  secrets: "lock",
  monitor: "monitor",
  datadog: "monitor",
  prometheus: "monitor",
  grafana: "monitor",
  observability: "monitor",
  logs: "monitor",
  user: "user",
  users: "user",
  person: "person",
  client: "webapp",
  web: "webapp",
  webapp: "webapp",
  browser: "browser",
  mobile: "mobile",
  ios: "mobile",
  android: "mobile",
  ai: "ai",
  llm: "ai",
  openai: "ai",
  gemini: "ai",
  analytics: "analytics",
  clickhouse: "analytics",
  bigquery: "analytics",
  snowflake: "analytics",
  cloud: "cloud",
  vpc: "cloud",
  external: "external"
};
function resolveIconKey(raw) {
  if (!raw) return "service";
  const normalized = raw.trim().toLowerCase().replace(/^["']|["']$/g, "");
  if (ICON_ALIAS_MAP[normalized]) return ICON_ALIAS_MAP[normalized];
  for (const [alias, key] of Object.entries(ICON_ALIAS_MAP)) {
    if (normalized.includes(alias)) return key;
  }
  return "service";
}
function stripInlineComment(line) {
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== "\\") {
      inQuote = !inQuote;
    } else if (!inQuote && ch === "/" && line[i + 1] === "/") {
      return line.slice(0, i);
    }
  }
  return line;
}
function unquote(s) {
  const t = s.trim();
  if (t.startsWith('"') && t.endsWith('"') || t.startsWith("'") && t.endsWith("'")) {
    return t.slice(1, -1).replace(/\\n/g, "\n");
  }
  return t;
}
function parseBracketProperties(raw) {
  const props = {};
  const inner = raw.trim().replace(/^\[/, "").replace(/\]$/, "");
  if (!inner) return props;
  const parts = [];
  let current = "";
  let inQuote = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '"' && inner[i - 1] !== "\\") {
      inQuote = !inQuote;
      current += ch;
    } else if (!inQuote && ch === ",") {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current);
  for (const part of parts) {
    const colonIdx = part.indexOf(":");
    if (colonIdx === -1) continue;
    const key = part.slice(0, colonIdx).trim();
    const val = unquote(part.slice(colonIdx + 1));
    if (key) props[key] = val;
  }
  return props;
}
function parseEntityHeader(raw) {
  const bracketIdx = raw.indexOf("[");
  if (bracketIdx !== -1) {
    const endBracket = raw.lastIndexOf("]");
    const name = unquote(raw.slice(0, bracketIdx));
    const props = endBracket > bracketIdx ? parseBracketProperties(raw.slice(bracketIdx, endBracket + 1)) : {};
    return { name, props };
  }
  return { name: unquote(raw), props: {} };
}
function splitListRespectingQuotes(raw) {
  const items = [];
  let cur = "";
  let inQuote = false;
  let bracketDepth = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"' && raw[i - 1] !== "\\") inQuote = !inQuote;
    else if (!inQuote && ch === "[") bracketDepth++;
    else if (!inQuote && ch === "]") bracketDepth = Math.max(0, bracketDepth - 1);
    else if (!inQuote && bracketDepth === 0 && ch === ",") {
      if (cur.trim()) items.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) items.push(cur.trim());
  return items;
}
var CONNECTOR_OPS = ["<-->", "-->", "<--", "<>", "--", ">", "<", "-"];
function parseChainedConnectionExpr(expr) {
  const operands = [];
  const operators = [];
  let inQuote = false;
  let bracketDepth = 0;
  let segStart = 0;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '"' && expr[i - 1] !== "\\") {
      inQuote = !inQuote;
      continue;
    }
    if (inQuote) continue;
    if (ch === "[") {
      bracketDepth++;
      continue;
    }
    if (ch === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
      continue;
    }
    if (bracketDepth > 0) continue;
    let matchedOp = null;
    for (const op of CONNECTOR_OPS) {
      if (expr.startsWith(op, i)) {
        if (op === "-") {
          const prev = expr[i - 1] || "";
          const next = expr[i + 1] || "";
          if (!/\s/.test(prev) || !/\s/.test(next)) continue;
        }
        matchedOp = op;
        break;
      }
    }
    if (matchedOp) {
      const left = expr.slice(segStart, i).trim();
      if (!left) return null;
      operands.push(left);
      operators.push(matchedOp);
      i += matchedOp.length - 1;
      segStart = i + 1;
    }
  }
  if (operators.length === 0) return null;
  const tail = expr.slice(segStart).trim();
  if (!tail) return null;
  operands.push(tail);
  return { operands, operators };
}
function findConnectionColon(line) {
  let inQuote = false;
  let bracketDepth = 0;
  let sawConnector = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== "\\") {
      inQuote = !inQuote;
    } else if (!inQuote && ch === "[") {
      bracketDepth++;
    } else if (!inQuote && ch === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (!inQuote && bracketDepth === 0) {
      if (ch === ">" || ch === "<" || ch === "-") {
        sawConnector = true;
      } else if (ch === ":" && sawConnector) {
        return i;
      }
    }
  }
  return -1;
}
function detectArchitectDiagramType(source) {
  const lines = source.split(/\r?\n/).map((l) => stripInlineComment(l).trim()).filter(Boolean);
  for (const line of lines) {
    const explicit = line.match(/^type\s+(cloud|erd|sequence|flowchart)\b/i);
    if (explicit) {
      return explicit[1].toLowerCase();
    }
  }
  const hasErdRelation = lines.some(
    (l) => /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+){1,2}\s*(<>|<|>|-)\s*[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+){1,2}/.test(l)
  );
  const hasErdColumnLine = lines.some(
    (l) => /^[a-z_][a-z0-9_]*\s+(uuid|string|varchar|text|int|integer|bigint|float|decimal|boolean|bool|timestamp|date|datetime|json|jsonb|enum|char\(\d+\))(?:\s+(pk|fk|unique|uq|nn|not null|nullable|index))*\b/i.test(
      l
    )
  );
  const hasErdEnum = lines.some((l) => /^enum\s+[A-Za-z_][A-Za-z0-9_]*\s*\{/i.test(l));
  if (hasErdRelation || hasErdColumnLine || hasErdEnum) return "erd";
  const hasCloudGroup = lines.some((l) => /\[[^\]]*\]\s*\{$/.test(l));
  const hasSequenceSyntax = !hasCloudGroup && lines.some(
    (l) => /^(activate|deactivate)\s+\S+/i.test(l) && !/\[[^\]]*\]/.test(l) && !/[<>]/.test(l) || /^(alt|opt|loop|par|break)\s*(\[.*\])?\s*\{$/i.test(l) || /^}\s*else\s*(\[.*\])?\s*\{$/i.test(l) || /^note\s*\[/i.test(l)
  );
  if (hasSequenceSyntax) return "sequence";
  const hasFlowchartShape = lines.some(
    (l) => /\[[^\]]*\bshape\s*:\s*(oval|diamond|parallelogram|cylinder|document|rectangle)\b/i.test(l)
  );
  if (hasFlowchartShape) return "flowchart";
  return "cloud";
}
function parseErdDsl(lines, result) {
  const entityMap = /* @__PURE__ */ new Map();
  let activeEntity = null;
  let activeEntityOpenLine = 0;
  let activeEnum = null;
  let activeEnumOpenLine = 0;
  let inIndexesBlock = false;
  let inIndexesOpenLine = 0;
  if (!result.erdEnums) result.erdEnums = [];
  const ensureEntity = (name, props = {}) => {
    const cleanId = unquote(name).trim();
    if (!cleanId) return null;
    const existing = entityMap.get(cleanId);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.color) existing.color = props.color;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.tags) {
        existing.tags = props.tags.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean);
      }
      return existing;
    }
    const entity = {
      id: cleanId,
      label: props.label || cleanId,
      color: props.color || "indigo",
      iconKey: props.icon ? resolveIconKey(props.icon) : "database",
      columns: [],
      indexes: [],
      tags: props.tags ? props.tags.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean) : void 0
    };
    entityMap.set(cleanId, entity);
    result.erdEntities.push(entity);
    result.nodes.push({
      id: cleanId,
      label: entity.label,
      groupId: null,
      iconKey: entity.iconKey || "database",
      color: entity.color,
      roleLayer: "ERD Table"
    });
    return entity;
  };
  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx];
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) continue;
    if (line === "}") {
      if (inIndexesBlock) {
        inIndexesBlock = false;
      } else if (activeEnum) {
        activeEnum = null;
      } else if (activeEntity) {
        activeEntity = null;
      } else {
        result.errors.push({ line: lineNum, message: "Unexpected closing brace `}` in ERD." });
      }
      continue;
    }
    if (activeEnum) {
      const val = unquote(line.replace(/,$/, "").trim()).split(/\s+/)[0];
      if (val) activeEnum.values.push(val);
      continue;
    }
    if (inIndexesBlock && activeEntity) {
      const idxMatch = line.match(/^\(?([^)]+)\)?(?:\s*\[([^\]]+)\])?$/);
      if (idxMatch) {
        const cols = idxMatch[1].split(",").map((c) => c.trim()).filter(Boolean);
        const rawMeta = idxMatch[2] || "";
        const meta = rawMeta.toLowerCase();
        const nameMatch = rawMeta.match(/name\s*:\s*['"]?([A-Za-z0-9_.-]+)['"]?/i);
        const customName = nameMatch?.[1]?.trim();
        if (!activeEntity.indexes) activeEntity.indexes = [];
        activeEntity.indexes.push({
          name: customName || `idx_${activeEntity.id.replace(/\./g, "_")}_${cols.join("_")}`,
          columns: cols,
          unique: meta.includes("unique") || meta.includes("pk")
        });
        if (meta.includes("pk")) {
          for (const col of activeEntity.columns) {
            if (cols.includes(col.name)) col.keyTag = "PK";
          }
        }
      }
      continue;
    }
    if (!activeEntity) {
      if (/^type\s+/i.test(line)) continue;
      const titleMatch = line.match(/^title\s+(.+)$/i);
      if (titleMatch) {
        result.title = unquote(titleMatch[1]);
        continue;
      }
      const dirMatch = line.match(/^direction\s+(right|down|left|up)$/i);
      if (dirMatch) {
        result.direction = dirMatch[1].toLowerCase();
        continue;
      }
      const colorModeMatch = line.match(/^colorMode\s+(pastel|bold|outline)$/i);
      if (colorModeMatch) {
        result.colorMode = colorModeMatch[1].toLowerCase();
        continue;
      }
      const styleModeMatch = line.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
      if (styleModeMatch) {
        result.styleMode = styleModeMatch[1].toLowerCase();
        continue;
      }
      const connStyleMatch = line.match(/^connectorStyle\s+(elbow|straight|arc)$/i);
      if (connStyleMatch) {
        result.connectorStyle = connStyleMatch[1].toLowerCase();
        continue;
      }
      const enumOpenMatch = line.match(/^enum\s+([A-Za-z0-9_.-]+)\s*\{$/i);
      if (enumOpenMatch) {
        const enumName = enumOpenMatch[1];
        activeEnum = { id: `enum_${enumName}`, name: enumName, values: [] };
        activeEnumOpenLine = lineNum;
        result.erdEnums.push(activeEnum);
        continue;
      }
    }
    if (activeEntity && /^indexes\s*\{$/i.test(line)) {
      inIndexesBlock = true;
      inIndexesOpenLine = lineNum;
      continue;
    }
    if (!activeEntity && line.endsWith("{")) {
      const headerRaw = line.slice(0, -1).trim().replace(/^table\s+/i, "");
      const { name, props } = parseEntityHeader(headerRaw);
      if (!name) {
        result.errors.push({ line: lineNum, message: "ERD entity is missing a table name before `{`." });
        continue;
      }
      activeEntity = ensureEntity(name, props);
      activeEntityOpenLine = lineNum;
      continue;
    }
    if (activeEntity) {
      const cleaned = line.replace(/,$/, "").trim();
      const bracketIdx = cleaned.indexOf("[");
      const colMain = bracketIdx !== -1 ? cleaned.slice(0, bracketIdx).trim() : cleaned;
      const bracketMeta = bracketIdx !== -1 ? cleaned.slice(bracketIdx).toLowerCase() : "";
      const tokens = colMain.split(/\s+/).filter(Boolean);
      if (tokens.length >= 1) {
        const colName = tokens[0];
        const dataType = tokens[1] || "string";
        const modTokens = tokens.slice(2).map((t) => t.toLowerCase());
        if (bracketMeta.includes("pk") || bracketMeta.includes("primary")) modTokens.push("pk");
        if (bracketMeta.includes("fk") || bracketMeta.includes("foreign") || bracketMeta.includes("ref:")) modTokens.push("fk");
        if (bracketMeta.includes("unique")) modTokens.push("unique");
        if (bracketMeta.includes("not null")) modTokens.push("nn");
        if (bracketMeta.includes("null") && !bracketMeta.includes("not null")) modTokens.push("nullable");
        let keyTag = "";
        if (modTokens.includes("pk") || modTokens.includes("primary")) keyTag = "PK";
        else if (modTokens.includes("fk") || modTokens.includes("foreign")) keyTag = "FK";
        else if (modTokens.includes("unique") || modTokens.includes("uq")) keyTag = "UQ";
        else if (modTokens.includes("nn") || modTokens.includes("not") && modTokens.includes("null")) {
          keyTag = "NN";
        }
        const isNullable = modTokens.includes("nullable") || modTokens.includes("null");
        let onDelete;
        if (/delete\s*:\s*cascade/i.test(bracketMeta)) onDelete = "CASCADE";
        else if (/delete\s*:\s*set\s*null/i.test(bracketMeta)) onDelete = "SET NULL";
        else if (/delete\s*:\s*restrict/i.test(bracketMeta)) onDelete = "RESTRICT";
        activeEntity.columns.push({
          name: colName,
          dataType,
          keyTag,
          modifiers: modTokens,
          isNullable,
          onDelete
        });
      }
      continue;
    }
    let mainExpr = line.replace(/^ref\s*:\s*/i, "");
    let relLabel;
    let relColor;
    let relNullable = false;
    let relOnDelete;
    const colonIdxPre = findConnectionColon(mainExpr);
    const trailingBracketMatch = mainExpr.match(/^(.*?)\s*(\[[^\]]+\])$/);
    if (trailingBracketMatch && colonIdxPre === -1) {
      mainExpr = trailingBracketMatch[1].trim();
      const props = parseBracketProperties(trailingBracketMatch[2]);
      if (props.color) relColor = props.color;
      if (props.label) relLabel = props.label;
      if ("nullable" in props || /\bnullable\b/i.test(trailingBracketMatch[2])) relNullable = true;
      if (props.delete) {
        const d = props.delete.toUpperCase();
        if (d.includes("CASCADE")) relOnDelete = "CASCADE";
        else if (d.includes("SET NULL")) relOnDelete = "SET NULL";
        else if (d.includes("RESTRICT")) relOnDelete = "RESTRICT";
      }
    }
    const colonIdx = findConnectionColon(mainExpr);
    if (colonIdx !== -1) {
      const lhs = mainExpr.slice(0, colonIdx).trim();
      const tail = mainExpr.slice(colonIdx + 1).trim();
      mainExpr = lhs;
      const bIdx = tail.indexOf("[");
      if (bIdx !== -1 && tail.endsWith("]")) {
        relLabel = unquote(tail.slice(0, bIdx)).trim() || void 0;
        const props = parseBracketProperties(tail.slice(bIdx));
        relColor = props.color;
        if ("nullable" in props || /\bnullable\b/i.test(tail.slice(bIdx))) relNullable = true;
        if (props.delete) {
          const d = props.delete.toUpperCase();
          if (d.includes("CASCADE")) relOnDelete = "CASCADE";
          else if (d.includes("SET NULL")) relOnDelete = "SET NULL";
          else if (d.includes("RESTRICT")) relOnDelete = "RESTRICT";
        }
      } else {
        relLabel = unquote(tail).trim() || void 0;
      }
    }
    const splitEntityCol = (ref) => {
      const clean = unquote(ref).trim();
      const parts = clean.split(".");
      if (parts.length >= 3) {
        return { entity: parts.slice(0, -1).join("."), col: parts[parts.length - 1] };
      }
      if (parts.length === 2) {
        if (entityMap.has(clean)) return { entity: clean };
        return { entity: parts[0], col: parts[1] };
      }
      return { entity: clean };
    };
    const relMatch = mainExpr.match(
      /^([A-Za-z0-9_."-]+)\s*(<>|<|>|-)\s*([A-Za-z0-9_."-]+)$/
    );
    if (relMatch) {
      const leftRef = splitEntityCol(relMatch[1]);
      const op = relMatch[2];
      const rightRef = splitEntityCol(relMatch[3]);
      const fromEntity = leftRef.entity;
      const fromCol = leftRef.col;
      const toEntity = rightRef.entity;
      const toCol = rightRef.col;
      ensureEntity(fromEntity);
      ensureEntity(toEntity);
      const relId = `erd_rel:${fromEntity}.${fromCol || ""}|${op}|${toEntity}.${toCol || ""}|${result.erdRelations.length}`;
      result.erdRelations.push({
        id: relId,
        fromEntity,
        fromColumn: fromCol,
        toEntity,
        toColumn: toCol,
        operator: op,
        label: relLabel,
        color: relColor,
        nullable: relNullable,
        onDelete: relOnDelete
      });
      result.connections.push({
        id: relId,
        from: fromEntity,
        to: toEntity,
        operator: op,
        label: relLabel,
        color: relColor
      });
    }
  }
  if (inIndexesBlock) {
    result.errors.push({ line: inIndexesOpenLine, message: "Unclosed `Indexes {` block \u2014 missing closing `}`." });
  }
  if (activeEnum) {
    result.errors.push({ line: activeEnumOpenLine, message: `Unclosed \`{\` block for enum "${activeEnum.name}" \u2014 missing closing \`}\`.` });
  }
  if (activeEntity) {
    result.errors.push({ line: activeEntityOpenLine, message: `Unclosed \`{\` block for table "${activeEntity.label}" \u2014 missing closing \`}\`.` });
  }
  return result;
}
function parseSequenceDsl(lines, result) {
  const participantMap = /* @__PURE__ */ new Map();
  const activeStacks = /* @__PURE__ */ new Map();
  const openBlocks = [];
  let stepCounter = 0;
  const ensureParticipant = (rawName, props = {}) => {
    const id = unquote(rawName).trim();
    if (!id) return null;
    const existing = participantMap.get(id);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.color) existing.color = props.color;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.subtitle) existing.subtitle = props.subtitle;
      return existing;
    }
    const p = {
      id,
      label: props.label || id,
      color: props.color || "white",
      iconKey: resolveIconKey(props.icon),
      subtitle: props.subtitle
    };
    participantMap.set(id, p);
    result.sequenceParticipants.push(p);
    result.nodes.push({
      id,
      label: p.label,
      groupId: null,
      iconKey: p.iconKey,
      color: p.color,
      subtitle: p.subtitle,
      roleLayer: "Participant"
    });
    return p;
  };
  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) return;
    if (/^type\s+/i.test(line)) return;
    const titleMatch = line.match(/^title\s+(.+)$/i);
    if (titleMatch) {
      result.title = unquote(titleMatch[1]);
      return;
    }
    const colorModeMatch = line.match(/^colorMode\s+(pastel|bold|outline)$/i);
    if (colorModeMatch) {
      result.colorMode = colorModeMatch[1].toLowerCase();
      return;
    }
    const styleModeMatch = line.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
    if (styleModeMatch) {
      result.styleMode = styleModeMatch[1].toLowerCase();
      return;
    }
    const elseMatch = line.match(/^}\s*else(?:\s*(\[.*\]))?\s*\{$/i);
    if (elseMatch) {
      const closing = openBlocks.pop();
      if (closing) {
        closing.endStep = Math.max(closing.startStep, stepCounter - 1);
      }
      const props2 = elseMatch[1] ? parseBracketProperties(elseMatch[1]) : {};
      const block = {
        id: `seq_blk_${result.sequenceBlocks.length}`,
        kind: "else",
        label: props2.label || "Else",
        color: props2.color || "rose",
        startStep: stepCounter,
        endStep: stepCounter,
        participantIds: [],
        openLine: lineNum
      };
      result.sequenceBlocks.push(block);
      openBlocks.push(block);
      return;
    }
    if (line === "}") {
      const closing = openBlocks.pop();
      if (closing) {
        closing.endStep = Math.max(closing.startStep, stepCounter - 1);
      } else {
        result.errors.push({ line: lineNum, message: "Unexpected closing brace `}` in Sequence diagram." });
      }
      return;
    }
    const blkMatch = line.match(/^(alt|opt|loop|par|break)(?:\s*(\[.*\]))?\s*\{$/i);
    if (blkMatch) {
      const kind = blkMatch[1].toLowerCase();
      const props2 = blkMatch[2] ? parseBracketProperties(blkMatch[2]) : {};
      const defaultColor = kind === "alt" ? "emerald" : kind === "loop" ? "indigo" : kind === "opt" ? "amber" : kind === "break" ? "rose" : "blue";
      const block = {
        id: `seq_blk_${result.sequenceBlocks.length}`,
        kind,
        label: props2.label || kind.toUpperCase(),
        color: props2.color || defaultColor,
        startStep: stepCounter,
        endStep: stepCounter,
        participantIds: [],
        openLine: lineNum
      };
      result.sequenceBlocks.push(block);
      openBlocks.push(block);
      return;
    }
    const actMatch = line.match(/^activate\s+(.+)$/i);
    if (actMatch) {
      const p = ensureParticipant(actMatch[1]);
      if (p) {
        const stack = activeStacks.get(p.id) || [];
        stack.push(Math.max(0, stepCounter - 1));
        activeStacks.set(p.id, stack);
      }
      return;
    }
    const deactMatch = line.match(/^deactivate\s+(.+)$/i);
    if (deactMatch) {
      const id = unquote(deactMatch[1]).trim();
      const stack = activeStacks.get(id);
      if (stack && stack.length > 0) {
        const startStep = stack.pop();
        result.sequenceActivations.push({
          participantId: id,
          startStep,
          endStep: Math.max(startStep, stepCounter - 1)
        });
      }
      return;
    }
    const noteMatch = line.match(/^note\s*(\[[^\]]+\])\s*:?\s*(.+)$/i);
    if (noteMatch) {
      const props2 = parseBracketProperties(noteMatch[1]);
      const targets = (props2.over || props2.on || "").split(",").map((s) => unquote(s).trim()).filter(Boolean);
      targets.forEach((t) => ensureParticipant(t));
      result.sequenceNotes.push({
        id: `seq_note_${result.sequenceNotes.length}`,
        stepIndex: stepCounter,
        participants: targets.length > 0 ? targets : [result.sequenceParticipants[0]?.id || "Client"],
        text: unquote(noteMatch[2]),
        color: props2.color || "amber"
      });
      stepCounter++;
      return;
    }
    let mainExpr = line;
    let msgLabel = "";
    let edgeProps = {};
    const colonIdx = findConnectionColon(line);
    if (colonIdx !== -1) {
      mainExpr = line.slice(0, colonIdx).trim();
      const tail = line.slice(colonIdx + 1).trim();
      const bIdx = tail.indexOf("[");
      if (bIdx !== -1 && tail.endsWith("]")) {
        msgLabel = unquote(tail.slice(0, bIdx)).trim();
        edgeProps = parseBracketProperties(tail.slice(bIdx));
      } else {
        msgLabel = unquote(tail).trim();
      }
    }
    const chain = parseChainedConnectionExpr(mainExpr);
    if (chain && chain.operands.length >= 2) {
      for (let s = 0; s < chain.operators.length; s++) {
        const fromEnt = parseEntityHeader(chain.operands[s]);
        const toEnt = parseEntityHeader(chain.operands[s + 1]);
        const op = chain.operators[s];
        const fromP = ensureParticipant(fromEnt.name, fromEnt.props);
        const toP = ensureParticipant(toEnt.name, toEnt.props);
        if (!fromP || !toP) continue;
        const seqOp = op === "-" ? ">" : op === "--" ? "-->" : op;
        const msgId = `seq_msg:${stepCounter}:${fromP.id}:${toP.id}`;
        const activeBlock = openBlocks[openBlocks.length - 1];
        result.sequenceMessages.push({
          id: msgId,
          stepIndex: stepCounter,
          from: fromP.id,
          to: toP.id,
          operator: seqOp,
          label: msgLabel,
          color: edgeProps.color,
          blockId: activeBlock?.id
        });
        result.connections.push({
          id: msgId,
          from: fromP.id,
          to: toP.id,
          operator: seqOp,
          label: msgLabel,
          color: edgeProps.color
        });
        for (const blk of openBlocks) {
          if (!blk.participantIds.includes(fromP.id)) blk.participantIds.push(fromP.id);
          if (!blk.participantIds.includes(toP.id)) blk.participantIds.push(toP.id);
          blk.endStep = stepCounter;
        }
        stepCounter++;
      }
      return;
    }
    const { name, props } = parseEntityHeader(line);
    if (name) {
      ensureParticipant(name, props);
    }
  });
  for (const [participantId, stack] of activeStacks.entries()) {
    while (stack.length > 0) {
      const startStep = stack.pop();
      result.sequenceActivations.push({
        participantId,
        startStep,
        endStep: Math.max(startStep, stepCounter - 1)
      });
    }
  }
  for (const blk of openBlocks) {
    result.errors.push({
      line: blk.openLine || lines.length,
      message: `Unclosed \`{\` block (${blk.kind}) \u2014 missing closing \`}\`.`
    });
  }
  return result;
}
function parseArchitectDsl(source) {
  const diagramType = detectArchitectDiagramType(source);
  const result = {
    diagramType,
    direction: diagramType === "flowchart" ? "down" : "right",
    colorMode: "pastel",
    styleMode: "shadow",
    connectorStyle: "elbow",
    nodes: [],
    groups: [],
    connections: [],
    erdEntities: [],
    erdRelations: [],
    sequenceParticipants: [],
    sequenceMessages: [],
    sequenceActivations: [],
    sequenceBlocks: [],
    sequenceNotes: [],
    legendPosition: "top-right",
    legendItems: [],
    errors: []
  };
  const lines = source.split(/\r?\n/);
  if (diagramType === "erd") {
    return parseErdDsl(lines, result);
  }
  if (diagramType === "sequence") {
    return parseSequenceDsl(lines, result);
  }
  const nodeMap = /* @__PURE__ */ new Map();
  const groupMap = /* @__PURE__ */ new Map();
  const groupStack = [];
  const groupOpenLineStack = [];
  let inLegend = false;
  let legendOpenLine = 0;
  const ensureNode = (rawName, props = {}, explicitGroup) => {
    const id = unquote(rawName).trim();
    if (!id) return null;
    if (groupMap.has(id)) return id;
    const validShape = (s) => {
      if (!s) return void 0;
      const lower = s.trim().toLowerCase();
      if (lower === "oval" || lower === "diamond" || lower === "rectangle" || lower === "parallelogram" || lower === "cylinder" || lower === "document") {
        return lower;
      }
      return void 0;
    };
    const validColorMode = (m) => {
      if (!m) return void 0;
      const lower = m.trim().toLowerCase();
      if (lower === "pastel" || lower === "bold" || lower === "outline") return lower;
      return void 0;
    };
    const validStatus = (s) => {
      if (!s) return void 0;
      const lower = s.trim().toLowerCase();
      if (lower === "production" || lower === "healthy" || lower === "staging" || lower === "degraded") {
        return lower;
      }
      return void 0;
    };
    const existing = nodeMap.get(id);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.color) existing.color = props.color;
      if (props.colorMode) existing.colorMode = validColorMode(props.colorMode);
      if (props.shape) existing.shape = validShape(props.shape);
      if (props.subtitle) existing.subtitle = props.subtitle;
      if (props.owner) existing.owner = props.owner;
      if (props.sla) existing.sla = props.sla;
      if (props.role) existing.roleLayer = props.role;
      if (props.link) existing.link = props.link;
      if (props.status) existing.status = validStatus(props.status);
      return id;
    }
    const parentGroupId = explicitGroup !== void 0 ? explicitGroup : groupStack[groupStack.length - 1] || null;
    const node = {
      id,
      label: props.label || id,
      groupId: parentGroupId,
      iconKey: resolveIconKey(props.icon),
      color: props.color || "white",
      colorMode: validColorMode(props.colorMode),
      shape: validShape(props.shape),
      subtitle: props.subtitle,
      owner: props.owner,
      sla: props.sla,
      roleLayer: props.role,
      link: props.link,
      status: validStatus(props.status)
    };
    nodeMap.set(id, node);
    result.nodes.push(node);
    if (parentGroupId) {
      const grp = groupMap.get(parentGroupId);
      if (grp && !grp.childrenIds.includes(id)) {
        grp.childrenIds.push(id);
      }
    }
    return id;
  };
  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) return;
    if (line === "}") {
      if (inLegend) {
        inLegend = false;
      } else if (groupStack.length > 0) {
        groupStack.pop();
        groupOpenLineStack.pop();
      } else {
        result.errors.push({ line: lineNum, message: "Unexpected closing brace `}`." });
      }
      return;
    }
    if (inLegend) {
      if (line.startsWith("[") && line.endsWith("]")) {
        const props2 = parseBracketProperties(line);
        if (props2.label) {
          result.legendItems.push({
            label: props2.label,
            color: props2.color,
            connection: props2.connection,
            icon: props2.icon,
            shape: props2.shape
          });
        }
      }
      return;
    }
    const legendMatch = line.match(/^legend(?:\s*(\[.*\]))?\s*\{$/i);
    if (legendMatch) {
      inLegend = true;
      legendOpenLine = lineNum;
      if (legendMatch[1]) {
        const lProps = parseBracketProperties(legendMatch[1]);
        if (lProps.position) result.legendPosition = lProps.position;
      }
      return;
    }
    if (!line.startsWith('"')) {
      if (/^type\s+/i.test(line)) return;
      const titleMatch = line.match(/^title\s+(.+)$/i);
      if (titleMatch) {
        result.title = unquote(titleMatch[1]);
        return;
      }
      const dirMatch = line.match(/^direction\s+(right|down|left|up)$/i);
      if (dirMatch) {
        result.direction = dirMatch[1].toLowerCase();
        return;
      }
      const colorModeMatch = line.match(/^colorMode\s+(pastel|bold|outline)$/i);
      if (colorModeMatch) {
        result.colorMode = colorModeMatch[1].toLowerCase();
        return;
      }
      const styleModeMatch = line.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
      if (styleModeMatch) {
        result.styleMode = styleModeMatch[1].toLowerCase();
        return;
      }
      const connStyleMatch = line.match(/^connectorStyle\s+(elbow|straight|arc)$/i);
      if (connStyleMatch) {
        result.connectorStyle = connStyleMatch[1].toLowerCase();
        return;
      }
      if (/^(typeface|textSize|wrap)\s+/i.test(line)) {
        return;
      }
    }
    if (line.endsWith("{")) {
      const headerRaw = line.slice(0, -1).trim();
      const { name: name2, props: props2 } = parseEntityHeader(headerRaw);
      if (!name2) {
        result.errors.push({ line: lineNum, message: "Group is missing a name before `{`." });
        return;
      }
      const parentId = groupStack[groupStack.length - 1] || null;
      const group = {
        id: name2,
        label: props2.label || name2,
        parentId,
        color: props2.color || "white",
        iconKey: props2.icon ? resolveIconKey(props2.icon) : void 0,
        childrenIds: [],
        childGroupIds: []
      };
      groupMap.set(name2, group);
      result.groups.push(group);
      if (parentId) {
        const parent = groupMap.get(parentId);
        if (parent && !parent.childGroupIds.includes(name2)) {
          parent.childGroupIds.push(name2);
        }
      }
      groupStack.push(name2);
      groupOpenLineStack.push(lineNum);
      return;
    }
    let mainExpr = line;
    let edgeLabel;
    let edgeProps = {};
    const connScan = findConnectionColon(line);
    if (connScan !== -1) {
      mainExpr = line.slice(0, connScan).trim();
      const tail = line.slice(connScan + 1).trim();
      const bracketIdx = tail.indexOf("[");
      if (bracketIdx !== -1 && tail.endsWith("]")) {
        edgeLabel = unquote(tail.slice(0, bracketIdx)).trim() || void 0;
        edgeProps = parseBracketProperties(tail.slice(bracketIdx));
      } else {
        edgeLabel = unquote(tail).trim() || void 0;
      }
    }
    const chain = parseChainedConnectionExpr(mainExpr);
    if (chain) {
      for (let segIdx = 0; segIdx < chain.operators.length; segIdx++) {
        const leftList = splitListRespectingQuotes(chain.operands[segIdx]);
        const operator = chain.operators[segIdx];
        const rightList = splitListRespectingQuotes(chain.operands[segIdx + 1]);
        const isLastSeg = segIdx === chain.operators.length - 1;
        for (const rawFrom of leftList) {
          const fromEntity = parseEntityHeader(rawFrom);
          const fromId = ensureNode(fromEntity.name, fromEntity.props);
          if (!fromId) continue;
          for (const rawTo of rightList) {
            const toEntity = parseEntityHeader(rawTo);
            const toId = ensureNode(toEntity.name, toEntity.props);
            if (!toId) continue;
            const connId = `edge:${fromId}|${operator}|${toId}|${result.connections.length}`;
            result.connections.push({
              id: connId,
              from: fromId,
              to: toId,
              operator,
              label: isLastSeg ? edgeLabel : void 0,
              color: edgeProps.color,
              connectorStyle: edgeProps.connectorStyle || void 0
            });
          }
        }
      }
      return;
    }
    const { name, props } = parseEntityHeader(line);
    if (name) {
      ensureNode(name, props);
    }
  });
  if (inLegend) {
    result.errors.push({
      line: legendOpenLine || lines.length,
      message: "Unclosed `{` block for legend \u2014 missing closing `}`."
    });
  }
  for (let i = 0; i < groupStack.length; i++) {
    result.errors.push({
      line: groupOpenLineStack[i] || lines.length,
      message: `Unclosed \`{\` block for group "${groupStack[i]}" \u2014 missing closing \`}\`.`
    });
  }
  return result;
}

// src/utils/freeformDiagramEngine.ts
var FREEFORM_SHAPES = [
  "rectangle",
  "oval",
  "circle",
  "ellipse",
  "diamond",
  "hexagon",
  "parallelogram",
  "trapezoid",
  "triangle",
  "cylinder",
  "document",
  "star"
];
var FREEFORM_ICON_SIZES = ["sm", "md", "lg", "xl"];
var FREEFORM_ARROWHEADS = [
  "arrow",
  "bar",
  "dot",
  "triangle",
  "crowFootSingle",
  "crowFootMany"
];
var FREEFORM_LINE_STYLES = ["solid", "dashed", "dotted"];
var FREEFORM_CONNECTOR_STYLES = ["elbow", "straight", "arc"];
var LIGHT_PALETTE = {
  white: { stroke: "#b4b9c2", fill: "#ffffff", groupFill: "rgba(255,255,255,0.92)", text: "#111827" },
  yellow: { stroke: "#a68219", fill: "#faf8f1", groupFill: "rgba(250,248,241,0.55)", text: "#5c450a" },
  green: { stroke: "#2f7a4a", fill: "#f2f8f4", groupFill: "rgba(242,248,244,0.55)", text: "#174428" },
  blue: { stroke: "#3b66b0", fill: "#f3f6fb", groupFill: "rgba(243,246,251,0.55)", text: "#1e3a6d" },
  purple: { stroke: "#7e49ab", fill: "#f7f4fa", groupFill: "rgba(247,244,250,0.55)", text: "#422261" },
  red: { stroke: "#b53838", fill: "#faf3f3", groupFill: "rgba(250,243,243,0.55)", text: "#6e1c1c" },
  orange: { stroke: "#bd5c28", fill: "#faf4f0", groupFill: "rgba(250,244,240,0.55)", text: "#6d3011" },
  black: { stroke: "#18181b", fill: "#f4f4f5", groupFill: "rgba(244,244,245,0.65)", text: "#111827" },
  teal: { stroke: "#227873", fill: "#f2f8f8", groupFill: "rgba(242,248,248,0.55)", text: "#134642" },
  gray: { stroke: "#6b7280", fill: "#f9fafb", groupFill: "rgba(249,250,251,0.65)", text: "#1f2937" },
  lightblue: { stroke: "#2c7ea8", fill: "#f2f8fb", groupFill: "rgba(242,248,251,0.55)", text: "#15445c" }
};
var DARK_PALETTE = {
  white: { stroke: "#94a3b8", fill: "#1e293b", groupFill: "rgba(30,41,59,0.45)", text: "#f8fafc" },
  yellow: { stroke: "#facc15", fill: "#422006", groupFill: "rgba(66,32,6,0.42)", text: "#fef08a" },
  green: { stroke: "#4ade80", fill: "#052e16", groupFill: "rgba(5,46,22,0.45)", text: "#bbf7d0" },
  blue: { stroke: "#60a5fa", fill: "#172554", groupFill: "rgba(23,37,84,0.45)", text: "#bfdbfe" },
  purple: { stroke: "#a78bfa", fill: "#2e1065", groupFill: "rgba(46,16,101,0.45)", text: "#ddd6fe" },
  red: { stroke: "#f87171", fill: "#450a0a", groupFill: "rgba(69,10,10,0.45)", text: "#fecaca" },
  orange: { stroke: "#fb923c", fill: "#431407", groupFill: "rgba(67,20,7,0.45)", text: "#fed7aa" },
  black: { stroke: "#cbd5e1", fill: "#0f172a", groupFill: "rgba(15,23,42,0.55)", text: "#f1f5f9" },
  teal: { stroke: "#2dd4bf", fill: "#042f2e", groupFill: "rgba(4,47,46,0.45)", text: "#99f6e4" },
  gray: { stroke: "#94a3b8", fill: "#1e293b", groupFill: "rgba(30,41,59,0.42)", text: "#e2e8f0" },
  lightblue: { stroke: "#38bdf8", fill: "#082f49", groupFill: "rgba(8,47,73,0.45)", text: "#bae6fd" }
};
function hexToRgb(hex) {
  const clean = hex.trim().replace(/^#/, "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.length === 6 ? clean : null;
  if (!full || !/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16)
  ];
}
function rgbToHex(r, g, b) {
  const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}
function resolveDiagramColor(color, theme = "light") {
  const key = (color || "white").trim().toLowerCase();
  const palette = theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
  if (key in palette) return palette[key];
  const rgb = hexToRgb(key);
  if (rgb) {
    const [r, g, b] = rgb;
    if (theme === "dark") {
      return {
        stroke: rgbToHex(r + (255 - r) * 0.35, g + (255 - g) * 0.35, b + (255 - b) * 0.35),
        fill: rgbToHex(r * 0.24, g * 0.24, b * 0.24),
        groupFill: `rgba(${Math.round(r * 0.24)},${Math.round(g * 0.24)},${Math.round(b * 0.24)},0.45)`,
        text: "#f1f5f9"
      };
    }
    return {
      stroke: rgbToHex(r * 0.72, g * 0.72, b * 0.72),
      fill: rgbToHex(r + (255 - r) * 0.78, g + (255 - g) * 0.78, b + (255 - b) * 0.78),
      groupFill: `rgba(${r},${g},${b},0.16)`,
      text: "#0f172a"
    };
  }
  return palette.blue;
}
var VALID_SHAPES = new Set(FREEFORM_SHAPES);
var VALID_ICON_SIZES = new Set(FREEFORM_ICON_SIZES);
var VALID_ARROWHEADS = new Set(FREEFORM_ARROWHEADS);
var VALID_LINE_STYLES = new Set(FREEFORM_LINE_STYLES);
var VALID_CONN_STYLES = new Set(FREEFORM_CONNECTOR_STYLES);
function isNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function validateFreeformDiagramJson(raw) {
  const issues = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      diagram: null,
      issues: [{ path: "$", message: "Freeform diagram must be a JSON object.", severity: "error" }]
    };
  }
  const obj = raw;
  if (!Array.isArray(obj.elements)) {
    return {
      ok: false,
      diagram: null,
      issues: [{ path: "$.elements", message: 'Missing required "elements" array.', severity: "error" }]
    };
  }
  const normalized = [];
  const ids = /* @__PURE__ */ new Set();
  const groupIds = /* @__PURE__ */ new Set();
  obj.elements.forEach((entry, idx) => {
    const p = `$.elements[${idx}]`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      issues.push({ path: p, message: "Element must be an object.", severity: "error" });
      return;
    }
    const el = entry;
    const tag = String(el.tag || "");
    if (tag === "Shape") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Shape requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      const shape = String(el.shape || "rectangle");
      if (!VALID_SHAPES.has(shape)) {
        issues.push({ path: `${p}.shape`, message: `Unsupported shape "${shape}".`, severity: "error" });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...el,
        tag: "Shape",
        id: el.id,
        shape,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
        width: isNum(el.width) && el.width > 0 ? el.width : 150,
        height: isNum(el.height) && el.height > 0 ? el.height : 60
      });
      return;
    }
    if (tag === "Icon") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Icon requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      if (typeof el.icon !== "string" || !el.icon.trim()) {
        issues.push({ path: `${p}.icon`, message: "Icon requires an icon name.", severity: "error" });
        return;
      }
      const size = String(el.size || "md");
      if (!VALID_ICON_SIZES.has(size)) {
        issues.push({ path: `${p}.size`, message: `Invalid icon size "${size}". Use sm|md|lg|xl.`, severity: "error" });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...el,
        tag: "Icon",
        id: el.id,
        icon: el.icon,
        size,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0
      });
      return;
    }
    if (tag === "Textbox") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Textbox requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...el,
        tag: "Textbox",
        id: el.id,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
        width: isNum(el.width) && el.width > 0 ? el.width : 180,
        height: isNum(el.height) && el.height > 0 ? el.height : 48,
        texts: Array.isArray(el.texts) ? el.texts : []
      });
      return;
    }
    if (tag === "Group") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Group requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      ids.add(el.id);
      groupIds.add(el.id);
      normalized.push({
        ...el,
        tag: "Group",
        id: el.id,
        x: isNum(el.x) ? el.x : 0,
        y: isNum(el.y) ? el.y : 0,
        width: isNum(el.width) && el.width > 0 ? el.width : 280,
        height: isNum(el.height) && el.height > 0 ? el.height : 180
      });
      return;
    }
    if (tag === "Divider") {
      if (typeof el.id !== "string" || !el.id.trim()) {
        issues.push({ path: `${p}.id`, message: "Divider requires a non-empty string id.", severity: "error" });
        return;
      }
      if (ids.has(el.id)) {
        issues.push({ path: `${p}.id`, message: `Duplicate element id "${el.id}".`, severity: "error" });
        return;
      }
      const x = isNum(el.x) ? el.x : 0;
      const y = isNum(el.y) ? el.y : 0;
      const len = isNum(el.length) && el.length > 0 ? el.length : 280;
      let start = [x, y];
      let end = el.orientation === "horizontal" ? [x + len, y] : [x, y + len];
      if (Array.isArray(el.start) && el.start.length === 2 && isNum(el.start[0]) && isNum(el.start[1])) {
        start = [el.start[0], el.start[1]];
      }
      if (Array.isArray(el.end) && el.end.length === 2 && isNum(el.end[0]) && isNum(el.end[1])) {
        end = [el.end[0], el.end[1]];
      }
      const lineStyle = el.lineStyle !== void 0 ? String(el.lineStyle) : "dashed";
      if (!VALID_LINE_STYLES.has(lineStyle)) {
        issues.push({ path: `${p}.lineStyle`, message: `Invalid lineStyle "${lineStyle}".`, severity: "error" });
        return;
      }
      ids.add(el.id);
      normalized.push({
        ...el,
        tag: "Divider",
        id: el.id,
        x,
        y,
        start,
        end,
        bend: isNum(el.bend) ? el.bend : 0,
        lineStyle
      });
      return;
    }
    if (tag === "Relationship") {
      if (typeof el.from !== "string" || !el.from.trim() || typeof el.to !== "string" || !el.to.trim()) {
        issues.push({ path: p, message: 'Relationship requires non-empty "from" and "to" element IDs.', severity: "error" });
        return;
      }
      if (el.startArrowhead !== void 0 && el.startArrowhead !== null && !VALID_ARROWHEADS.has(String(el.startArrowhead))) {
        issues.push({ path: `${p}.startArrowhead`, message: `Invalid arrowhead "${String(el.startArrowhead)}".`, severity: "error" });
        return;
      }
      if (el.endArrowhead !== void 0 && el.endArrowhead !== null && !VALID_ARROWHEADS.has(String(el.endArrowhead))) {
        issues.push({ path: `${p}.endArrowhead`, message: `Invalid arrowhead "${String(el.endArrowhead)}".`, severity: "error" });
        return;
      }
      const lineStyle = el.lineStyle !== void 0 ? String(el.lineStyle) : "solid";
      if (!VALID_LINE_STYLES.has(lineStyle)) {
        issues.push({ path: `${p}.lineStyle`, message: `Invalid lineStyle "${lineStyle}".`, severity: "error" });
        return;
      }
      const connStyle = el.connectorStyle !== void 0 ? String(el.connectorStyle) : "elbow";
      if (!VALID_CONN_STYLES.has(connStyle)) {
        issues.push({ path: `${p}.connectorStyle`, message: `Invalid connectorStyle "${connStyle}".`, severity: "error" });
        return;
      }
      normalized.push({
        ...el,
        tag: "Relationship",
        from: el.from,
        to: el.to,
        startArrowhead: el.startArrowhead ?? null,
        endArrowhead: el.endArrowhead === void 0 ? "arrow" : el.endArrowhead,
        lineStyle,
        connectorStyle: connStyle
      });
      return;
    }
    issues.push({
      path: `${p}.tag`,
      message: `Unknown element tag "${tag}". Expected Shape|Icon|Textbox|Group|Divider|Relationship.`,
      severity: "error"
    });
  });
  normalized.forEach((el, idx) => {
    const p = `$.elements[${idx}]`;
    if ("containerId" in el && el.containerId && !groupIds.has(el.containerId)) {
      issues.push({
        path: `${p}.containerId`,
        message: `Container group "${el.containerId}" does not exist.`,
        severity: "warning"
      });
    }
    if (el.tag === "Relationship") {
      if (!ids.has(el.from)) {
        issues.push({ path: `${p}.from`, message: `Source element "${el.from}" does not exist.`, severity: "error" });
      }
      if (!ids.has(el.to)) {
        issues.push({ path: `${p}.to`, message: `Target element "${el.to}" does not exist.`, severity: "error" });
      }
    }
  });
  const hasErrors = issues.some((i) => i.severity === "error");
  return {
    ok: !hasErrors,
    diagram: {
      title: typeof obj.title === "string" ? obj.title : void 0,
      elements: normalized
    },
    issues
  };
}
function parseFreeformEraserdiagram(raw) {
  const trimmed = raw.trim();
  const body = trimmed.replace(/^freeform-diagram\s*\r?\n\r?\n/i, "");
  try {
    const parsed = JSON.parse(body);
    return validateFreeformDiagramJson(parsed);
  } catch (err) {
    return {
      ok: false,
      diagram: null,
      issues: [
        {
          path: "$",
          message: `Invalid Freeform JSON: ${err instanceof Error ? err.message : "parse error"}`,
          severity: "error"
        }
      ]
    };
  }
}
function escapeXml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function getElementBounds(el) {
  if (el.tag === "Shape" || el.tag === "Group" || el.tag === "Textbox") {
    return { x: el.x, y: el.y, w: el.width, h: el.height };
  }
  if (el.tag === "Icon") {
    const s = el.size === "xl" ? 72 : el.size === "lg" ? 56 : el.size === "sm" ? 32 : 44;
    return { x: el.x, y: el.y, w: s, h: s };
  }
  if (el.tag === "Divider") {
    const minX = Math.min(el.start[0], el.end[0]);
    const minY = Math.min(el.start[1], el.end[1]);
    return {
      x: minX,
      y: minY,
      w: Math.max(8, Math.abs(el.end[0] - el.start[0])),
      h: Math.max(8, Math.abs(el.end[1] - el.start[1]))
    };
  }
  return null;
}
function renderFreeformToSvg(diagram, options = {}) {
  const theme = options.theme === "dark" ? "dark" : "light";
  const showBg = options.background !== false;
  const bg = theme === "dark" ? "#0f1115" : "#ffffff";
  const ink = theme === "dark" ? "#f8fafc" : "#0f172a";
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const boundsById = /* @__PURE__ */ new Map();
  for (const el of diagram.elements) {
    const b = getElementBounds(el);
    if (!b) continue;
    if ("id" in el && el.id) boundsById.set(el.id, b);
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
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}" font-family="Inter, system-ui, sans-serif">`,
    `<defs><marker id="ff-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${theme === "dark" ? "#94a3b8" : "#334155"}"/></marker></defs>`
  ];
  if (showBg) {
    parts.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${bg}"/>`);
  }
  if (diagram.title) {
    parts.push(
      `<text x="${vx + 24}" y="${vy + 32}" font-size="16" font-weight="600" fill="${ink}">${escapeXml(diagram.title)}</text>`
    );
  }
  for (const el of diagram.elements) {
    if (el.tag !== "Group") continue;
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
  for (const el of diagram.elements) {
    if (el.tag !== "Divider") continue;
    const c = resolveDiagramColor(el.color || "gray", theme);
    const [sx, sy] = el.start;
    const [ex, ey] = el.end;
    const mx = (sx + ex) / 2 + (el.bend || 0);
    const my = (sy + ey) / 2;
    const dash = el.lineStyle === "dotted" ? "2 5" : el.lineStyle === "solid" ? "" : "6 5";
    parts.push(
      `<path d="M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}" fill="none" stroke="${c.stroke}" stroke-width="1.5"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`
    );
    if (el.label) {
      parts.push(
        `<text x="${mx}" y="${my - 6}" text-anchor="middle" font-size="11" fill="${c.stroke}">${escapeXml(el.label)}</text>`
      );
    }
  }
  for (const el of diagram.elements) {
    if (el.tag === "Shape") {
      const c = resolveDiagramColor(el.color, theme);
      const label = el.texts?.map((t) => t.text).join("\n") || "";
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      if (el.shape === "diamond") {
        parts.push(
          `<polygon points="${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`
        );
      } else if (el.shape === "oval" || el.shape === "circle" || el.shape === "ellipse") {
        parts.push(
          `<ellipse cx="${cx}" cy="${cy}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`
        );
      } else if (el.shape === "cylinder") {
        const ry = Math.min(12, el.height * 0.18);
        parts.push(
          `<path d="M ${el.x} ${el.y + ry} L ${el.x} ${el.y + el.height - ry} A ${el.width / 2} ${ry} 0 0 0 ${el.x + el.width} ${el.y + el.height - ry} L ${el.x + el.width} ${el.y + ry} Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/><ellipse cx="${cx}" cy="${el.y + ry}" rx="${el.width / 2}" ry="${ry}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`
        );
      } else {
        const rx = el.corners === "sharp" ? 0 : el.corners === "pill" ? el.height / 2 : 8;
        parts.push(
          `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${rx}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="${el.borderWidth || 1.5}"/>`
        );
      }
      if (label) {
        parts.push(
          `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12" font-weight="500" fill="${c.text}">${escapeXml(label)}</text>`
        );
      }
    } else if (el.tag === "Icon") {
      const b = boundsById.get(el.id);
      const c = resolveDiagramColor(el.color || "teal", theme);
      const label = el.texts?.map((t) => t.text).join(" ") || el.icon;
      parts.push(
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/><text x="${b.x + b.w / 2}" y="${b.y + b.h / 2 + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="${c.text}">${escapeXml(el.icon.slice(0, 4).toUpperCase())}</text><text x="${b.x + b.w / 2}" y="${b.y + b.h + 15}" text-anchor="middle" font-size="11" fill="${ink}">${escapeXml(label)}</text>`
      );
    } else if (el.tag === "Textbox") {
      const text = el.texts.map((t) => t.text).join(" ");
      parts.push(
        `<text x="${el.x + 6}" y="${el.y + 18}" font-size="12" fill="${ink}">${escapeXml(text)}</text>`
      );
    }
  }
  for (const el of diagram.elements) {
    if (el.tag !== "Relationship") continue;
    const fromB = boundsById.get(el.from);
    const toB = boundsById.get(el.to);
    if (!fromB || !toB) continue;
    const c = resolveDiagramColor(el.color || "gray", theme);
    const x1 = fromB.x + fromB.w / 2;
    const y1 = fromB.y + fromB.h / 2;
    const x2 = toB.x + toB.w / 2;
    const y2 = toB.y + toB.h / 2;
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    const d = el.connectorStyle === "straight" ? `M ${x1} ${y1} L ${x2} ${y2}` : el.connectorStyle === "arc" ? `M ${x1} ${y1} Q ${midX} ${Math.min(y1, y2) - 42} ${x2} ${y2}` : `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    const dash = el.lineStyle === "dashed" ? "6 4" : el.lineStyle === "dotted" ? "2 4" : "";
    parts.push(
      `<path d="${d}" fill="none" stroke="${c.stroke}" stroke-width="1.5"${dash ? ` stroke-dasharray="${dash}"` : ""}${el.endArrowhead ? ' marker-end="url(#ff-arrow)"' : ""}/>`
    );
    if (el.label) {
      parts.push(
        `<text x="${midX}" y="${midY - 6}" text-anchor="middle" font-size="11" fill="${ink}">${escapeXml(el.label)}</text>`
      );
    }
  }
  parts.push("</svg>");
  return parts.join("\n");
}

// src/utils/bpmnDslEngine.ts
function unquote2(s) {
  const t = s.trim();
  if (t.startsWith('"') && t.endsWith('"') || t.startsWith("'") && t.endsWith("'")) {
    return t.slice(1, -1);
  }
  return t;
}
function parseProps(bracket) {
  const out = {};
  if (!bracket) return out;
  const inner = bracket.trim().replace(/^\[|\]$/g, "");
  const parts = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '"' && inner[i - 1] !== "\\") inQ = !inQ;
    if (ch === "," && !inQ) {
      parts.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur);
  for (const part of parts) {
    const colon = part.indexOf(":");
    if (colon < 1) continue;
    const k = part.slice(0, colon).trim().toLowerCase();
    const v = unquote2(part.slice(colon + 1));
    out[k] = v;
  }
  return out;
}
function sanitizeId(raw) {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "node";
}
function parseBpmnDsl(source) {
  const parsed = {
    direction: "right",
    layout: "compact",
    colorMode: "pastel",
    styleMode: "shadow",
    typeface: "rough",
    textSize: "small",
    legendPosition: "top-right",
    legendItems: [],
    pools: [],
    connections: [],
    diagnostics: []
  };
  const lines = source.split(/\r?\n/);
  const poolNames = /* @__PURE__ */ new Set();
  const laneNames = /* @__PURE__ */ new Set();
  const objectByName = /* @__PURE__ */ new Map();
  let currentPool = null;
  let currentLane = null;
  let inLegend = false;
  let globalOrder = 0;
  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i].replace(/\/\/.*$/, "").trim();
    if (!rawLine) continue;
    if (inLegend) {
      if (rawLine === "}") {
        inLegend = false;
        continue;
      }
      parsed.legendItems.push(rawLine);
      continue;
    }
    if (rawLine === "}") {
      if (currentLane) {
        currentLane = null;
      } else if (currentPool) {
        currentPool = null;
      } else {
        parsed.diagnostics.push({
          line: lineNum,
          message: "Unexpected closing brace `}`.",
          severity: "error"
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
      parsed.title = unquote2(titleMatch[1]);
      continue;
    }
    const dirMatch = rawLine.match(/^direction\s+(right|down)$/i);
    if (dirMatch && !currentPool) {
      parsed.direction = dirMatch[1].toLowerCase();
      continue;
    }
    const layoutMatch = rawLine.match(/^layout\s+(compact|sequential)$/i);
    if (layoutMatch && !currentPool) {
      parsed.layout = layoutMatch[1].toLowerCase();
      continue;
    }
    const cmMatch = rawLine.match(/^colorMode\s+(pastel|bold|outline)$/i);
    if (cmMatch && !currentPool) {
      parsed.colorMode = cmMatch[1].toLowerCase();
      continue;
    }
    const smMatch = rawLine.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
    if (smMatch && !currentPool) {
      parsed.styleMode = smMatch[1].toLowerCase();
      continue;
    }
    const tfMatch = rawLine.match(/^typeface\s+(rough|clean|mono)$/i);
    if (tfMatch && !currentPool) {
      parsed.typeface = tfMatch[1].toLowerCase();
      continue;
    }
    const tsMatch = rawLine.match(/^textSize\s+(small|medium|large)$/i);
    if (tsMatch && !currentPool) {
      parsed.textSize = tsMatch[1].toLowerCase();
      continue;
    }
    const blockMatch = rawLine.match(/^(".*?"|[^\[{]+?)(?:\s*(\[.*\]))?\s*\{$/);
    if (blockMatch) {
      const name = unquote2(blockMatch[1]);
      const props = parseProps(blockMatch[2]);
      if (!currentPool) {
        const pool = {
          id: `pool_${sanitizeId(name)}_${parsed.pools.length}`,
          name,
          label: props.label || name,
          color: props.color || "blue",
          icon: props.icon,
          lanes: []
        };
        parsed.pools.push(pool);
        poolNames.add(name);
        currentPool = pool;
      } else if (!currentLane) {
        const lane = {
          id: `lane_${sanitizeId(name)}_${currentPool.lanes.length}`,
          name,
          label: props.label || name,
          poolId: currentPool.id,
          color: currentPool.color,
          // Inherits pool color by spec
          icon: props.icon,
          objects: []
        };
        currentPool.lanes.push(lane);
        laneNames.add(name);
        currentLane = lane;
      } else {
        parsed.diagnostics.push({
          line: lineNum,
          message: "BPMN supports Pool { Lane { Object } } (maximum 2 container levels).",
          severity: "error"
        });
      }
      continue;
    }
    const connMatch = rawLine.match(
      /^(".*?"|[^><\-]+?)\s*(-->|-->|<--|<-->|--|>|<|<>|-)\s*(".*?"|[^:\[]+?)(?:\s*:\s*([^\[]+?))?(?:\s*(\[.*\]))?$/
    );
    if (connMatch && !currentPool && !currentLane) {
      const fromName = unquote2(connMatch[1]);
      const op = connMatch[2];
      const toName = unquote2(connMatch[3]);
      const label = connMatch[4] ? unquote2(connMatch[4]) : void 0;
      const props = parseProps(connMatch[5]);
      if (poolNames.has(fromName) || laneNames.has(fromName) || poolNames.has(toName) || laneNames.has(toName)) {
        parsed.diagnostics.push({
          line: lineNum,
          message: `Ignored BPMN connection targeting pool/lane directly: "${fromName} ${op} ${toName}".`,
          severity: "warning"
        });
        continue;
      }
      const flowType = op.includes("--") ? "message" : "sequence";
      parsed.connections.push({
        id: `conn_${parsed.connections.length + 1}`,
        from: fromName,
        to: toName,
        flowType,
        label: label || props.label,
        color: props.color,
        line: lineNum
      });
      continue;
    }
    if (currentPool) {
      if (!currentLane) {
        const autoLane = {
          id: `lane_default_${currentPool.lanes.length}`,
          name: `${currentPool.name} Main`,
          label: "Main",
          poolId: currentPool.id,
          color: currentPool.color,
          objects: []
        };
        currentPool.lanes.push(autoLane);
        currentLane = autoLane;
      }
      const objMatch = rawLine.match(/^(".*?"|[^\[]+?)(?:\s*(\[.*\]))?$/);
      if (objMatch) {
        const name = unquote2(objMatch[1]);
        const props = parseProps(objMatch[2]);
        const kindRaw = (props.type || "activity").toLowerCase();
        const kind = kindRaw === "event" || kindRaw === "gateway" ? kindRaw : "activity";
        const obj = {
          id: `obj_${sanitizeId(name)}_${globalOrder}`,
          label: props.label || name,
          kind,
          poolId: currentPool.id,
          laneId: currentLane.id,
          color: props.color || currentLane.color,
          icon: props.icon,
          link: props.link,
          orderIndex: globalOrder++
        };
        currentLane.objects.push(obj);
        objectByName.set(name, obj);
      }
      continue;
    }
    parsed.diagnostics.push({
      line: lineNum,
      message: `Unrecognized BPMN statement: "${rawLine}".`,
      severity: "warning"
    });
  }
  if (currentLane || currentPool || inLegend) {
    parsed.diagnostics.push({
      line: lines.length,
      message: "Unclosed `{` block in BPMN diagram.",
      severity: "error"
    });
  }
  for (const c of parsed.connections) {
    if (!objectByName.has(c.from)) {
      parsed.diagnostics.push({
        line: c.line,
        message: `Connection source "${c.from}" is not defined inside any pool/lane.`,
        severity: "warning"
      });
    }
    if (!objectByName.has(c.to)) {
      parsed.diagnostics.push({
        line: c.line,
        message: `Connection target "${c.to}" is not defined inside any pool/lane.`,
        severity: "warning"
      });
    }
  }
  return parsed;
}
function layoutBpmnDiagram(parsed) {
  const pad = 32;
  const headerW = 44;
  const laneLabelW = 110;
  const cellW = 172;
  const laneH = 116;
  const objW = 128;
  const objH = 54;
  const poolGap = 28;
  const pools = [];
  const lanes = [];
  const objects = [];
  const rectByName = /* @__PURE__ */ new Map();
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
  const cols = parsed.layout === "sequential" ? Math.max(1, totalGlobalObjects) : Math.max(1, maxCols);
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
        height: laneH
      });
      lane.objects.forEach((obj, localIdx) => {
        const colIdx = parsed.layout === "sequential" ? obj.orderIndex : localIdx;
        const w = obj.kind === "activity" ? objW : 56;
        const h = obj.kind === "activity" ? objH : 56;
        const ox = pad + headerW + laneLabelW + colIdx * cellW + Math.round((cellW - w) / 2);
        const oy = laneY + Math.round((laneH - h) / 2);
        const rect = { x: ox, y: oy, width: w, height: h };
        objects.push({ ...obj, ...rect });
        rectByName.set(obj.label, rect);
        const key = obj.id.replace(/^obj_/, "").replace(/_\d+$/, "");
        if (!rectByName.has(key)) rectByName.set(key, rect);
      });
      laneY += laneH;
    }
    maxRight = Math.max(maxRight, pad + poolW + pad);
    cursorY += poolH + poolGap;
  }
  const connections = parsed.connections.map((conn) => {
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
        [ax, ay],
        [midX, ay],
        [midX, by],
        [bx, by]
      ]
    };
  }).filter((x) => x !== null);
  return {
    width: Math.max(560, maxRight),
    height: Math.max(240, cursorY + pad),
    pools,
    lanes,
    objects,
    connections
  };
}
function formatBpmnDsl(source) {
  const parsed = parseBpmnDsl(source);
  const out = [];
  if (parsed.title) out.push(`title ${parsed.title}`);
  out.push(`direction ${parsed.direction}`);
  if (parsed.layout !== "compact") out.push(`layout ${parsed.layout}`);
  if (parsed.colorMode !== "pastel") out.push(`colorMode ${parsed.colorMode}`);
  if (parsed.styleMode !== "shadow") out.push(`styleMode ${parsed.styleMode}`);
  if (parsed.typeface !== "rough") out.push(`typeface ${parsed.typeface}`);
  if (parsed.textSize !== "small") out.push(`textSize ${parsed.textSize}`);
  out.push("");
  for (const pool of parsed.pools) {
    const pProps = [];
    if (pool.color) pProps.push(`color: ${pool.color}`);
    if (pool.icon) pProps.push(`icon: ${pool.icon}`);
    out.push(`${pool.name}${pProps.length ? ` [${pProps.join(", ")}]` : ""} {`);
    for (const lane of pool.lanes) {
      const lProps = [];
      if (lane.icon) lProps.push(`icon: ${lane.icon}`);
      out.push(`  ${lane.name}${lProps.length ? ` [${lProps.join(", ")}]` : ""} {`);
      for (const obj of lane.objects) {
        const oProps = [];
        if (obj.kind !== "activity") oProps.push(`type: ${obj.kind}`);
        if (obj.icon) oProps.push(`icon: ${obj.icon}`);
        out.push(`    ${obj.label}${oProps.length ? ` [${oProps.join(", ")}]` : ""}`);
      }
      out.push("  }");
    }
    out.push("}");
    out.push("");
  }
  for (const conn of parsed.connections) {
    const op = conn.flowType === "message" ? "-->" : ">";
    out.push(`${conn.from} ${op} ${conn.to}${conn.label ? `: ${conn.label}` : ""}`);
  }
  return out.join("\n").trim() + "\n";
}
function xmlEsc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function compileBpmnToXml(parsed) {
  const layout = layoutBpmnDiagram(parsed);
  const processLines = [];
  const shapeLines = [];
  const edgeLines = [];
  for (const pool of layout.pools) {
    shapeLines.push(
      `      <bpmndi:BPMNShape id="${xmlEsc(pool.id)}_di" bpmnElement="${xmlEsc(pool.id)}" isHorizontal="true">`,
      `        <dc:Bounds x="${pool.x}" y="${pool.y}" width="${pool.width}" height="${pool.height}"/>`,
      `      </bpmndi:BPMNShape>`
    );
  }
  for (const obj of layout.objects) {
    const tag = obj.kind === "event" ? "bpmn:task" : obj.kind === "gateway" ? "bpmn:exclusiveGateway" : "bpmn:task";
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
      `    <bpmn:sequenceFlow id="${eid}" sourceRef="${xmlEsc(src)}" targetRef="${xmlEsc(tgt)}"${conn.label ? ` name="${xmlEsc(conn.label)}"` : ""}/>`
    );
    const wps = conn.points.map(([x, y]) => `        <di:waypoint x="${x}" y="${y}"/>`).join("\n");
    edgeLines.push(
      `      <bpmndi:BPMNEdge id="${eid}_di" bpmnElement="${eid}">
${wps}
      </bpmndi:BPMNEdge>`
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
    `</bpmn:definitions>`
  ].join("\n");
}
function renderBpmnToSvg(parsed, options = {}) {
  const theme = options.theme === "dark" ? "dark" : "light";
  const layout = layoutBpmnDiagram(parsed);
  const bg = theme === "dark" ? "#0f1115" : "#ffffff";
  const ink = theme === "dark" ? "#f8fafc" : "#0f172a";
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}" font-family="Inter, system-ui, sans-serif">`,
    `<rect x="0" y="0" width="${layout.width}" height="${layout.height}" fill="${bg}"/>`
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
    if (o.kind === "event") {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="24" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
    } else if (o.kind === "gateway") {
      parts.push(`<polygon points="${cx},${o.y} ${o.x + o.width},${cy} ${cx},${o.y + o.height} ${o.x},${cy}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
    } else {
      parts.push(`<rect x="${o.x}" y="${o.y}" width="${o.width}" height="${o.height}" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"/>`);
    }
    parts.push(`<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="500" fill="${c.text}">${xmlEsc(o.label)}</text>`);
  }
  for (const conn of layout.connections) {
    const c = resolveDiagramColor(conn.color || "gray", theme);
    const d = conn.points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
    parts.push(`<path d="${d}" fill="none" stroke="${c.stroke}" stroke-width="1.5"${conn.flowType === "message" ? ' stroke-dasharray="5 4"' : ""}/>`);
  }
  parts.push("</svg>");
  return parts.join("\n");
}

// src/utils/dslFacade.ts
var ARCH_TO_CANONICAL = {
  cloud: "cloud-architecture-diagram",
  flowchart: "flowchart-diagram",
  erd: "entity-relationship-diagram",
  sequence: "sequence-diagram"
};
function detectCanonicalDiagramType(source) {
  const trimmed = source.trim();
  if (/^freeform-diagram\b/i.test(trimmed) || trimmed.startsWith("{") && trimmed.includes('"elements"')) {
    return "freeform-diagram";
  }
  if (/^layout\s+(compact|sequential)\b/im.test(trimmed) || /\btype\s*:\s*(activity|event|gateway)\b/i.test(trimmed)) {
    return "bpmn-diagram";
  }
  const arch = parseArchitectDsl(trimmed);
  return ARCH_TO_CANONICAL[arch.diagramType] || "cloud-architecture-diagram";
}
function parseAnyDiagram(source, explicitType) {
  const diagramType = explicitType || detectCanonicalDiagramType(source);
  if (diagramType === "freeform-diagram") {
    const res = parseFreeformEraserdiagram(source);
    const els = res.diagram?.elements || [];
    return {
      ok: res.ok,
      diagramType,
      title: res.diagram?.title,
      diagnostics: res.issues.map((i) => ({
        line: 1,
        message: `${i.path}: ${i.message}`,
        severity: i.severity
      })),
      nodeCount: els.filter((e) => e.tag === "Shape" || e.tag === "Icon" || e.tag === "Textbox").length,
      edgeCount: els.filter((e) => e.tag === "Relationship").length,
      groupCount: els.filter((e) => e.tag === "Group").length,
      parsed: res.diagram
    };
  }
  if (diagramType === "bpmn-diagram") {
    const res = parseBpmnDsl(source);
    const layout = layoutBpmnDiagram(res);
    const hasErrors2 = res.diagnostics.some((d) => d.severity === "error");
    return {
      ok: !hasErrors2,
      diagramType,
      title: res.title,
      diagnostics: res.diagnostics,
      nodeCount: layout.objects.length,
      edgeCount: res.connections.length,
      groupCount: layout.pools.length + layout.lanes.length,
      parsed: res
    };
  }
  const parsed = parseArchitectDsl(source);
  const rawErrors = Array.isArray(parsed.errors) ? parsed.errors : [];
  const diagnostics = rawErrors.map((e) => ({
    line: e.line || 1,
    message: e.message,
    severity: /unclosed|syntax|invalid|error|missing/i.test(e.message) ? "error" : "warning"
  }));
  const hasErrors = diagnostics.some((d) => d.severity === "error");
  const nodeCount = parsed.diagramType === "erd" ? parsed.erdEntities.length : parsed.diagramType === "sequence" ? parsed.sequenceParticipants.length : parsed.nodes.length;
  const edgeCount = parsed.diagramType === "erd" ? parsed.erdRelations.length : parsed.diagramType === "sequence" ? parsed.sequenceMessages.length : parsed.connections.length;
  return {
    ok: !hasErrors,
    diagramType,
    title: parsed.title || void 0,
    diagnostics,
    nodeCount,
    edgeCount,
    groupCount: parsed.groups.length,
    parsed
  };
}
function formatAnyDiagram(source, explicitType) {
  const diagramType = explicitType || detectCanonicalDiagramType(source);
  if (diagramType === "freeform-diagram") {
    const res = parseFreeformEraserdiagram(source);
    if (!res.diagram) return source;
    return `freeform-diagram

${JSON.stringify(res.diagram, null, 2)}
`;
  }
  if (diagramType === "bpmn-diagram") {
    return formatBpmnDsl(source);
  }
  return source.split(/\r?\n/).map((l) => l.replace(/\s+$/, "")).join("\n").trim() + "\n";
}
var VALID_FREEFORM_SHAPE_SET = /* @__PURE__ */ new Set([
  "rectangle",
  "oval",
  "circle",
  "ellipse",
  "diamond",
  "hexagon",
  "parallelogram",
  "trapezoid",
  "triangle",
  "cylinder",
  "document",
  "star"
]);
function convertDslToFreeformDiagram(source) {
  const normalizedSource = source.replace(/\{\s*(?=[^\r\n\s}])/g, "{\n").replace(/([^\r\n\s{])\s*\}/g, "$1\n}");
  const parsed = parseArchitectDsl(normalizedSource);
  const elements = [];
  const groupBounds = /* @__PURE__ */ new Map();
  const nodesByGroup = /* @__PURE__ */ new Map();
  for (const n of parsed.nodes) {
    const gkey = n.groupId || "__root__";
    if (!nodesByGroup.has(gkey)) nodesByGroup.set(gkey, []);
    nodesByGroup.get(gkey).push(n);
  }
  let cursorX = 60;
  let cursorY = 60;
  for (const g of parsed.groups) {
    const children = nodesByGroup.get(g.id) || [];
    const cols = Math.max(1, Math.min(3, children.length || 1));
    const rows = Math.max(1, Math.ceil(children.length / cols));
    const gw = cols * 190 + 50;
    const gh = rows * 100 + 70;
    groupBounds.set(g.id, { x: cursorX, y: cursorY, w: gw, h: gh });
    elements.push({
      tag: "Group",
      id: g.id,
      x: cursorX,
      y: cursorY,
      width: gw,
      height: gh,
      color: g.color || "white",
      title: { text: g.label || g.id, icon: g.iconKey }
    });
    children.forEach((node, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const rawShape = String(node.shape || "rectangle").toLowerCase();
      const shape = VALID_FREEFORM_SHAPE_SET.has(rawShape) ? rawShape : "rectangle";
      elements.push({
        tag: "Shape",
        id: node.id,
        shape,
        x: cursorX + 26 + col * 190,
        y: cursorY + 46 + row * 100,
        width: 156,
        height: 62,
        color: node.color || g.color || "white",
        icon: node.iconKey,
        containerId: g.id,
        texts: [{ text: node.label || node.id }],
        link: node.link
      });
    });
    cursorX += gw + 64;
  }
  const rootNodes = nodesByGroup.get("__root__") || [];
  rootNodes.forEach((node, idx) => {
    const rawShape = String(node.shape || "rectangle").toLowerCase();
    const shape = VALID_FREEFORM_SHAPE_SET.has(rawShape) ? rawShape : "rectangle";
    elements.push({
      tag: "Shape",
      id: node.id,
      shape,
      x: cursorX + idx % 3 * 190,
      y: cursorY + Math.floor(idx / 3) * 100,
      width: 156,
      height: 62,
      color: node.color || "white",
      icon: node.iconKey,
      texts: [{ text: node.label || node.id }],
      link: node.link
    });
  });
  for (const conn of parsed.connections) {
    elements.push({
      tag: "Relationship",
      id: conn.id,
      from: conn.from,
      to: conn.to,
      label: conn.label || void 0,
      color: conn.color || void 0,
      startArrowhead: conn.operator.includes("<") ? "arrow" : null,
      endArrowhead: conn.operator.includes(">") ? "arrow" : null,
      lineStyle: conn.operator.includes("--") ? "dashed" : "solid",
      connectorStyle: conn.connectorStyle || parsed.connectorStyle || "elbow"
    });
  }
  return {
    title: parsed.title || "Converted Diagram",
    elements
  };
}
function renderDiagramToSvg(diagramType, input) {
  if (diagramType === "freeform-diagram" && input.freeformDiagram) {
    return renderFreeformToSvg(input.freeformDiagram, {
      theme: input.theme,
      background: input.background
    });
  }
  if (diagramType === "bpmn-diagram" && input.code) {
    return renderBpmnToSvg(parseBpmnDsl(input.code), { theme: input.theme });
  }
  if (input.code) {
    const ff = convertDslToFreeformDiagram(input.code);
    return renderFreeformToSvg(ff, { theme: input.theme, background: input.background });
  }
  return renderFreeformToSvg({ title: "Empty Diagram", elements: [] }, { theme: input.theme });
}

// server/services/eraserbotPipeline.ts
function slugId(raw) {
  const clean = raw.trim().replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return clean || "Node";
}
function parseUnifiedDiffFiles(diffText) {
  const entries = [];
  let current = null;
  for (const line of diffText.split(/\r?\n/)) {
    const diffHeader = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
    if (diffHeader) {
      if (current) entries.push(current);
      current = {
        filename: diffHeader[2].trim(),
        status: "modified",
        addedLines: [],
        removedLines: []
      };
      continue;
    }
    const plusFile = line.match(/^\+\+\+\s+(?:b\/)?(.+)$/);
    if (plusFile && !current) {
      current = {
        filename: plusFile[1].trim(),
        status: "modified",
        addedLines: [],
        removedLines: []
      };
      continue;
    }
    if (!current) continue;
    if (line.startsWith("new file mode")) {
      current.status = "added";
    } else if (line.startsWith("deleted file mode")) {
      current.status = "removed";
    } else if (line.startsWith("+") && !line.startsWith("+++")) {
      current.addedLines.push(line.slice(1));
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      current.removedLines.push(line.slice(1));
    }
  }
  if (current) entries.push(current);
  return entries;
}
function iconForTerraformType(tfType) {
  const t = tfType.toLowerCase();
  if (t.includes("db") || t.includes("rds") || t.includes("sql") || t.includes("dynamo")) return "database";
  if (t.includes("redis") || t.includes("cache") || t.includes("elasticache")) return "redis";
  if (t.includes("s3") || t.includes("bucket") || t.includes("storage")) return "aws-s3";
  if (t.includes("sqs") || t.includes("sns") || t.includes("pubsub") || t.includes("kafka")) return "kafka";
  if (t.includes("lambda") || t.includes("function")) return "aws-lambda";
  if (t.includes("vpc") || t.includes("subnet") || t.includes("security_group")) return "shield";
  if (t.includes("lb") || t.includes("gateway") || t.includes("ingress")) return "globe";
  return "server";
}
function scanLinesForEntities(file, lines, change) {
  const out = [];
  const lower = file.filename.toLowerCase();
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("//") || line.startsWith("#") || line.startsWith("--")) continue;
    if (lower.endsWith(".sql")) {
      const m = line.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?([a-zA-Z0-9_.-]+)[`"']?/i);
      if (m) {
        out.push({ id: slugId(`tbl_${m[1]}`), name: m[1], source: "sql", icon: "database", change, file: file.filename });
      }
      continue;
    }
    if (lower.endsWith(".prisma")) {
      const m = line.match(/^model\s+([A-Za-z0-9_]+)\s*\{?/);
      if (m) {
        out.push({ id: slugId(`mdl_${m[1]}`), name: m[1], source: "prisma", icon: "database", change, file: file.filename });
      }
      continue;
    }
    if (lower.endsWith(".tf")) {
      const m = line.match(/^resource\s+"([^"]+)"\s+"([^"]+)"/);
      if (m) {
        out.push({
          id: slugId(`${m[1]}_${m[2]}`),
          name: `${m[2]} (${m[1]})`,
          source: "terraform",
          icon: iconForTerraformType(m[1]),
          change,
          file: file.filename
        });
      }
      continue;
    }
    if (lower.includes("openapi") || lower.includes("swagger")) {
      const m = line.match(/^["']?(\/[a-zA-Z0-9_/{}-]+)["']?\s*:/);
      if (m) {
        out.push({ id: slugId(`api_${m[1]}`), name: m[1], source: "openapi", icon: "globe", change, file: file.filename });
      }
      continue;
    }
    if (/\.(ts|js|mjs|cjs)$/.test(lower)) {
      const m = line.match(/\.(get|post|put|patch|delete)\(\s*['"`](\/api\/[^'"`]+)['"`]/i);
      if (m) {
        out.push({
          id: slugId(`rt_${m[1]}_${m[2]}`),
          name: `${m[1].toUpperCase()} ${m[2]}`,
          source: "route",
          icon: "server",
          change,
          file: file.filename
        });
      }
      continue;
    }
    if (lower.endsWith(".yaml") || lower.endsWith(".yml")) {
      const k8s = line.match(/^kind:\s*(Deployment|StatefulSet|Service|Ingress|CronJob)\b/i);
      if (k8s) {
        out.push({
          id: slugId(`k8s_${k8s[1]}_${out.length + 1}`),
          name: `K8s ${k8s[1]}`,
          source: "k8s",
          icon: k8s[1].toLowerCase() === "ingress" ? "globe" : "server",
          change,
          file: file.filename
        });
      }
    }
  }
  return out;
}
function extractArchitectureChanges(files) {
  const byId = /* @__PURE__ */ new Map();
  for (const file of files) {
    for (const e of scanLinesForEntities(file, file.removedLines, "removed")) {
      byId.set(e.id, e);
    }
    for (const e of scanLinesForEntities(file, file.addedLines, "added")) {
      const prev = byId.get(e.id);
      if (prev && prev.change === "removed") {
        byId.set(e.id, { ...e, change: "modified" });
      } else {
        byId.set(e.id, e);
      }
    }
  }
  return Array.from(byId.values()).slice(0, 60);
}
function synthesizeDslFromChanges(entities, title = "Eraserbot Architecture Sync") {
  const active = entities.filter((e) => e.change !== "removed");
  if (active.length === 0) {
    return `title ${title}
direction right
Repo [icon: github, color: white] > Monitor [icon: server, color: white]`;
  }
  const lines = [`title ${title}`, "direction right"];
  const groups = /* @__PURE__ */ new Map();
  for (const e of active) {
    const key = e.source === "sql" || e.source === "prisma" ? "DataLayer" : e.source === "terraform" || e.source === "k8s" ? "Infrastructure" : "ApiLayer";
    const arr = groups.get(key) || [];
    arr.push(e);
    groups.set(key, arr);
  }
  for (const [groupName, items] of groups.entries()) {
    lines.push(`${groupName} [color: white] {`);
    for (const item of items) {
      const cleanLabel = item.name.replace(/["\[\]]/g, "").slice(0, 36);
      lines.push(`  ${item.id} [label: "${cleanLabel}", icon: ${item.icon}, color: white]`);
    }
    lines.push("}");
  }
  const apiNodes = groups.get("ApiLayer") || [];
  const infraNodes = groups.get("Infrastructure") || [];
  const dataNodes = groups.get("DataLayer") || [];
  if (apiNodes[0] && dataNodes[0]) {
    lines.push(`${apiNodes[0].id} > ${dataNodes[0].id}: queries`);
  }
  if (apiNodes[0] && infraNodes[0]) {
    lines.push(`${apiNodes[0].id} > ${infraNodes[0].id}: deploys`);
  }
  if (infraNodes[0] && dataNodes[0]) {
    lines.push(`${infraNodes[0].id} > ${dataNodes[0].id}: persists`);
  }
  return lines.join("\n");
}
async function fetchGitHubPrFiles(repo, prNumber, token, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/pulls/${prNumber}/files?per_page=100`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Calque-Schema-Bot"
      }
    });
    if (!res.ok) return { ok: false, error: `GitHub PR files fetch failed (HTTP ${res.status})` };
    const data = await res.json();
    const files = data.map((f) => {
      const patch = typeof f.patch === "string" ? f.patch : "";
      const addedLines = [];
      const removedLines = [];
      for (const line of patch.split(/\r?\n/)) {
        if (line.startsWith("+") && !line.startsWith("+++")) addedLines.push(line.slice(1));
        else if (line.startsWith("-") && !line.startsWith("---")) removedLines.push(line.slice(1));
      }
      const status = f.status === "added" || f.status === "removed" || f.status === "renamed" ? f.status : "modified";
      return { filename: String(f.filename || "unknown"), status, addedLines, removedLines };
    });
    return { ok: true, files };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error fetching PR files" };
  }
}
async function commitDiagramToGitHubBranch(repo, branch, filePath, content, message, token, fetchImpl = fetch) {
  try {
    let sha;
    const getRes = await fetchImpl(
      `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "Calque-Schema-Bot"
        }
      }
    );
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    }
    const putRes = await fetchImpl(`https://api.github.com/repos/${repo}/contents/${filePath}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "Calque-Schema-Bot"
      },
      body: JSON.stringify({
        message,
        branch,
        content: Buffer.from(content, "utf8").toString("base64"),
        ...sha ? { sha } : {}
      })
    });
    if (!putRes.ok) {
      return { committed: false, reason: `GitHub Contents API returned HTTP ${putRes.status}`, path: filePath };
    }
    const json = await putRes.json().catch(() => ({}));
    return { committed: true, path: filePath, url: json.content?.html_url };
  } catch (err) {
    return { committed: false, reason: err instanceof Error ? err.message : "Network error committing to Git", path: filePath };
  }
}
function buildEraserbotSummaryMarkdown(repo, entities, prNumber) {
  const added = entities.filter((e) => e.change === "added");
  const modified = entities.filter((e) => e.change === "modified");
  const removed = entities.filter((e) => e.change === "removed");
  const heading = prNumber ? `### Calque Schema Bot \u2014 PR #${prNumber} (\`${repo}\`)` : `### Calque Schema Bot \u2014 Architecture Diff (\`${repo}\`)`;
  const lines = [
    heading,
    "",
    `Detected **${added.length} added**, **${modified.length} modified**, and **${removed.length} removed** architecture component(s).`
  ];
  if (added.length > 0) {
    lines.push("", "**Added**", ...added.slice(0, 15).map((e) => `- \`[${e.source}]\` **${e.name}** (\`${e.file}\`)`));
  }
  if (modified.length > 0) {
    lines.push("", "**Modified**", ...modified.slice(0, 15).map((e) => `- \`[${e.source}]\` **${e.name}** (\`${e.file}\`)`));
  }
  if (removed.length > 0) {
    lines.push("", "**Removed**", ...removed.slice(0, 15).map((e) => `- \`[${e.source}]\` ~~${e.name}~~ (\`${e.file}\`)`));
  }
  return lines.join("\n");
}
async function runEraserbotPipeline(options) {
  const warnings = [];
  let mode = "dry-run";
  let files = [];
  if (options.unifiedDiff && options.unifiedDiff.trim()) {
    files = parseUnifiedDiffFiles(options.unifiedDiff);
  } else if (options.prNumber && options.githubToken) {
    const fetched = await fetchGitHubPrFiles(
      options.repo,
      options.prNumber,
      options.githubToken,
      options.fetchImpl
    );
    if (fetched.ok) {
      files = fetched.files;
      mode = "live-github";
    } else {
      warnings.push(fetched.error);
    }
  } else if (Array.isArray(options.changedFiles) && options.changedFiles.length > 0) {
    files = options.changedFiles.map((f) => ({
      filename: f,
      status: "modified",
      addedLines: [],
      removedLines: []
    }));
    warnings.push("No unified diff supplied \u2014 file names only analyzed (dry-run).");
  } else {
    warnings.push("No unifiedDiff provided and GITHUB_APP_TOKEN not configured (dry-run).");
  }
  const entities = extractArchitectureChanges(files);
  const dsl = synthesizeDslFromChanges(entities, options.title || options.repo);
  const svg = renderDiagramToSvg("cloud-architecture-diagram", {
    code: dsl,
    theme: "light",
    background: true
  });
  const summaryMarkdown = buildEraserbotSummaryMarkdown(options.repo, entities, options.prNumber);
  let gitCommit = {
    committed: false,
    reason: options.saveToGit ? "Dry-run or missing GITHUB_APP_TOKEN / branch" : "saveToGit disabled"
  };
  if (options.saveToGit && options.githubToken && options.branch) {
    const outPath = (options.outputPath || "docs/architecture/schema-diagram.svg").replace(/^\/+/, "");
    gitCommit = await commitDiagramToGitHubBranch(
      options.repo,
      options.branch,
      outPath,
      svg,
      `chore(schema): update architecture diagram (${entities.length} changes)`,
      options.githubToken,
      options.fetchImpl
    );
  }
  return {
    repo: options.repo,
    prNumber: options.prNumber,
    branch: options.branch,
    mode,
    filesAnalyzed: files.length,
    entities,
    dsl,
    svg,
    summaryMarkdown,
    gitCommit,
    warnings
  };
}

// server/routes/schemaPlatformRoutes.ts
function matchMonitorPaths(monitorPaths, changedFiles) {
  if (!monitorPaths || monitorPaths.length === 0) return changedFiles.length > 0;
  return changedFiles.some(
    (file) => monitorPaths.some((pattern) => {
      const clean = pattern.trim().replace(/^\.?\//, "").replace(/\*+$/, "");
      if (!clean) return false;
      const normFile = file.trim().replace(/^\.?\//, "");
      return normFile === clean || normFile.startsWith(clean);
    })
  );
}
function verifyGitHubSignature(rawPayload, signatureHeader, secret) {
  if (!signatureHeader || !secret) return false;
  const expected = `sha256=${crypto4.createHmac("sha256", secret).update(rawPayload).digest("hex")}`;
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto4.timingSafeEqual(a, b);
}
var platformStoreLocks = /* @__PURE__ */ new Map();
function withPlatformStoreLock(dataDir2, fn) {
  const key = path4.resolve(dataDir2);
  const prev = platformStoreLocks.get(key) || Promise.resolve();
  const next = prev.catch(() => void 0).then(fn);
  platformStoreLocks.set(key, next.finally(() => {
    if (platformStoreLocks.get(key) === next) platformStoreLocks.delete(key);
  }));
  return next;
}
function safeString(v, maxLen) {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : "";
}
function hashToken(raw) {
  return crypto4.createHash("sha256").update(raw).digest("hex");
}
async function loadSchemaPlatformStore(dataDir2) {
  const storage2 = getStorageAdapter({ dataDir: dataDir2 });
  const legacyPath = path4.join(dataDir2, "schema-platform.json");
  const parsed = migrateJsonFileToStorage(storage2, "schema", "platform", legacyPath) || storage2.get("schema", "platform");
  if (!parsed) {
    return { monitors: [], tokens: [], runs: [], seenDeliveries: [] };
  }
  return {
    monitors: Array.isArray(parsed.monitors) ? parsed.monitors : [],
    tokens: Array.isArray(parsed.tokens) ? parsed.tokens : [],
    runs: Array.isArray(parsed.runs) ? parsed.runs : [],
    seenDeliveries: Array.isArray(parsed.seenDeliveries) ? parsed.seenDeliveries : []
  };
}
async function saveSchemaPlatformStore(dataDir2, store) {
  const storage2 = getStorageAdapter({ dataDir: dataDir2 });
  storage2.set("schema", "platform", store);
}
async function verifySchemaApiToken(dataDir2, rawToken) {
  if (!rawToken || !rawToken.startsWith("cs_")) return { ok: false };
  const candidateHashBuf = Buffer.from(hashToken(rawToken), "hex");
  return withPlatformStoreLock(dataDir2, async () => {
    const store = await loadSchemaPlatformStore(dataDir2);
    const now = Date.now();
    const match = store.tokens.find((t) => {
      if (!t.tokenHash || typeof t.tokenHash !== "string") return false;
      const storedBuf = Buffer.from(t.tokenHash, "hex");
      if (storedBuf.length !== candidateHashBuf.length) return false;
      return crypto4.timingSafeEqual(storedBuf, candidateHashBuf);
    });
    if (!match) return { ok: false };
    if (match.expiresAt && Date.parse(match.expiresAt) <= now) return { ok: false };
    match.lastUsedAt = new Date(now).toISOString();
    await saveSchemaPlatformStore(dataDir2, store);
    const scope = match.scope === "read" || match.scope === "admin" || match.scope === "read-write" ? match.scope : "read-write";
    return {
      ok: true,
      token: { id: match.id, label: match.label, prefix: match.prefix, scope }
    };
  });
}
var PLATFORM_MCP_TOOLS = [
  ...SCHEMA_GOVERNANCE_MCP_TOOLS,
  {
    name: "schema_list_monitors",
    description: "List configured Eraserbot / Schema Bot PR architecture monitors.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "schema_create_monitor",
    description: "Create a repository PR monitor that regenerates a canonical architecture diagram.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        repo: { type: "string" },
        prompt: { type: "string" },
        saveToGit: { type: "boolean" }
      },
      required: ["name", "repo", "prompt"]
    }
  },
  {
    name: "eraserbot_run_monitor",
    description: "Run the Eraserbot PR diff & architecture regeneration pipeline on a monitor or pasted unified diff.",
    inputSchema: {
      type: "object",
      properties: {
        monitorId: { type: "string" },
        repo: { type: "string" },
        prNumber: { type: "number" },
        branch: { type: "string" },
        unifiedDiff: { type: "string" },
        changedFiles: { type: "array", items: { type: "string" } },
        saveToGit: { type: "boolean" }
      },
      required: ["repo"]
    }
  },
  {
    name: "schema_list_versions",
    description: "List immutable server-side version snapshots for a Schema sceneId.",
    inputSchema: { type: "object", properties: { sceneId: { type: "string" } }, required: ["sceneId"] }
  },
  {
    name: "schema_save_version",
    description: "Save a new immutable version snapshot for a Schema sceneId.",
    inputSchema: {
      type: "object",
      properties: {
        sceneId: { type: "string" },
        label: { type: "string" },
        author: { type: "string" },
        elements: { type: "array" },
        proposalMarkdown: { type: "string" },
        architectureDsl: { type: "string" }
      },
      required: ["sceneId"]
    }
  },
  {
    name: "schema_diff_versions",
    description: "Compute structured element, doc, and DSL diff between two Schema version snapshots.",
    inputSchema: {
      type: "object",
      properties: {
        sceneId: { type: "string" },
        fromId: { type: "string" },
        toId: { type: "string" }
      },
      required: ["sceneId", "fromId", "toId"]
    }
  },
  {
    name: "schema_list_chats",
    description: "List persistent Schema AI chat threads stored in SQLite/Postgres.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "schema_render_diagram",
    description: "Deterministically render Architecture/Flowchart/ERD/Sequence/BPMN DSL into crisp SVG.",
    inputSchema: {
      type: "object",
      properties: {
        code: { type: "string" },
        diagramType: { type: "string" },
        theme: { type: "string", enum: ["light", "dark"] }
      },
      required: ["code"]
    }
  },
  {
    name: "schema_import_models",
    description: "Parse and optionally commit SQL, Prisma, Terraform, OpenAPI, CSV, JSON, or YAML models into governance.",
    inputSchema: {
      type: "object",
      properties: {
        format: { type: "string" },
        content: { type: "string" },
        sourceLabel: { type: "string" },
        commit: { type: "boolean" }
      },
      required: ["format", "content"]
    }
  }
];
var VALID_IMPORT_FORMATS = /* @__PURE__ */ new Set([
  "sql",
  "prisma",
  "terraform",
  "openapi",
  "csv",
  "json"
]);
var VALID_MODEL_KINDS = /* @__PURE__ */ new Set([
  "Gateway",
  "Service",
  "Datastore",
  "Cache",
  "Event Bus",
  "Client",
  "Storage",
  "Boundary",
  "ERD Table",
  "External",
  "Network",
  "Component"
]);
function parseYamlModelsToJson(yamlText) {
  const items = [];
  let current = null;
  for (const rawLine of yamlText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("- ")) {
      if (current && Object.keys(current).length > 0) items.push(current);
      current = {};
      const rest = line.slice(2).trim();
      const idx = rest.indexOf(":");
      if (idx > 0) {
        current[rest.slice(0, idx).trim()] = rest.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      }
    } else if (current) {
      const idx = line.indexOf(":");
      if (idx > 0) {
        current[line.slice(0, idx).trim()] = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  if (current && Object.keys(current).length > 0) items.push(current);
  return JSON.stringify(items);
}
async function postGitHubPrComment(repo, prNumber, body, token, fetchImpl = fetch) {
  if (!token) {
    return { posted: false, reason: "GITHUB_APP_TOKEN not configured" };
  }
  if (!repo || !prNumber || prNumber <= 0) {
    return { posted: false, reason: "Missing repository or PR number" };
  }
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/issues/${prNumber}/comments`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "Calque-Schema-Bot"
      },
      body: JSON.stringify({ body })
    });
    if (!res.ok) {
      return { posted: false, reason: `GitHub API returned HTTP ${res.status}` };
    }
    const json = await res.json().catch(() => ({}));
    return { posted: true, commentUrl: json.html_url };
  } catch (err) {
    return { posted: false, reason: err instanceof Error ? err.message : "Network error posting comment" };
  }
}
async function executeSchemaMcpTool(dataDir2, toolName, args) {
  if (toolName === "schema_list_monitors") {
    const store = await loadSchemaPlatformStore(dataDir2);
    return { ok: true, payload: store.monitors };
  }
  if (toolName === "schema_list_versions") {
    const sceneId = safeString(args.sceneId, 120).replace(/[^a-zA-Z0-9_.-]/g, "");
    if (!sceneId) return { ok: false, code: -32602, message: "sceneId is required." };
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const list = storage2.get("schema_versions", sceneId) || [];
    return {
      ok: true,
      payload: list.map(({ elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta }) => meta)
    };
  }
  if (toolName === "schema_save_version") {
    const sceneId = safeString(args.sceneId, 120).replace(/[^a-zA-Z0-9_.-]/g, "");
    if (!sceneId) return { ok: false, code: -32602, message: "sceneId is required." };
    const elements = Array.isArray(args.elements) ? args.elements.slice(0, 2e3) : [];
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const created = storage2.transaction(() => {
      const existing = storage2.get("schema_versions", sceneId) || [];
      const nextRev = existing.reduce((max, v) => Math.max(max, Number(v.rev) || 0), 0) + 1;
      const rec = {
        id: `ver_${crypto4.randomBytes(6).toString("hex")}`,
        sceneId,
        rev: nextRev,
        label: safeString(args.label, 120) || "MCP Checkpoint",
        author: safeString(args.author, 80) || "MCP Agent",
        elementCount: elements.length,
        elements,
        proposalMarkdown: typeof args.proposalMarkdown === "string" ? args.proposalMarkdown.slice(0, 2e5) : "",
        architectureDsl: typeof args.architectureDsl === "string" ? args.architectureDsl.slice(0, 12e4) : "",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      storage2.set("schema_versions", sceneId, [rec, ...existing].slice(0, 100));
      return rec;
    });
    const { elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta } = created;
    return { ok: true, payload: meta };
  }
  if (toolName === "schema_diff_versions") {
    const sceneId = safeString(args.sceneId, 120).replace(/[^a-zA-Z0-9_.-]/g, "");
    const fromId = safeString(args.fromId, 64);
    const toId = safeString(args.toId, 64);
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const list = storage2.get("schema_versions", sceneId) || [];
    const fromVer = list.find((v) => v.id === fromId);
    const toVer = list.find((v) => v.id === toId);
    if (!fromVer || !toVer) return { ok: false, code: -32004, message: "One or both versions not found." };
    const fromMap = new Map(fromVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
    const toMap = new Map(toVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
    let addedCount = 0;
    let removedCount = 0;
    let changedCount = 0;
    for (const [id, raw] of toMap.entries()) {
      if (!fromMap.has(id)) addedCount += 1;
      else if (fromMap.get(id) !== raw) changedCount += 1;
    }
    for (const id of fromMap.keys()) if (!toMap.has(id)) removedCount += 1;
    return {
      ok: true,
      payload: {
        fromRev: fromVer.rev,
        toRev: toVer.rev,
        addedCount,
        removedCount,
        changedCount,
        markdownChanged: fromVer.proposalMarkdown !== toVer.proposalMarkdown,
        dslChanged: fromVer.architectureDsl !== toVer.architectureDsl
      }
    };
  }
  if (toolName === "schema_list_chats") {
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    return { ok: true, payload: storage2.list("schema_chats").map((r) => r.value) };
  }
  if (toolName === "schema_render_diagram") {
    const code = typeof args.code === "string" ? args.code.slice(0, 12e4) : "";
    if (!code.trim()) return { ok: false, code: -32602, message: "code is required." };
    const dt = safeString(args.diagramType, 48) || "cloud-architecture-diagram";
    const theme = args.theme === "dark" ? "dark" : "light";
    const parsed = parseAnyDiagram(code, dt);
    if (!parsed.ok) return { ok: false, code: -32602, message: "Invalid diagram DSL." };
    const svg = renderDiagramToSvg(parsed.diagramType, { code, theme, background: true });
    return {
      ok: true,
      payload: {
        diagramType: parsed.diagramType,
        stats: { nodes: parsed.nodeCount, edges: parsed.edgeCount, groups: parsed.groupCount },
        svg
      }
    };
  }
  if (toolName === "schema_import_models") {
    const fmtRaw = safeString(args.format, 20).toLowerCase();
    const content = typeof args.content === "string" ? args.content.slice(0, 25e4) : "";
    if (!content.trim()) return { ok: false, code: -32602, message: "content is required." };
    const effectiveFormat = fmtRaw === "yaml" || fmtRaw === "yml" ? "json" : VALID_IMPORT_FORMATS.has(fmtRaw) ? fmtRaw : "json";
    const effectiveContent = fmtRaw === "yaml" || fmtRaw === "yml" ? parseYamlModelsToJson(content) : content;
    const sourceLabel = safeString(args.sourceLabel, 120) || `mcp.${fmtRaw || "json"}`;
    const gov = await loadServerSchemaGovernance(dataDir2);
    const { records, warnings } = parseSchemaImportToModels(effectiveContent, effectiveFormat, sourceLabel);
    const preview = computeImportDiffPreview(gov.models, records, effectiveFormat, sourceLabel, warnings);
    if (args.commit && records.length > 0) {
      const byKey = new Map(gov.models.map((m) => [m.key, m]));
      const now = (/* @__PURE__ */ new Date()).toISOString();
      for (const rec of records) {
        const key = rec.key || slugifyModelKey(rec.name || "model");
        const prev = byKey.get(key);
        byKey.set(
          key,
          prev ? { ...prev, ...rec, key, id: prev.id, rev: prev.rev + 1, createdAt: prev.createdAt, updatedAt: now, lastSyncedAt: now } : {
            id: rec.id || `mod_${crypto4.randomBytes(6).toString("hex")}`,
            key,
            name: rec.name || key,
            kind: rec.kind || "Component",
            systemGroup: rec.systemGroup || "Imported",
            description: rec.description || "",
            owner: rec.owner || "Unassigned",
            capability: rec.capability || "",
            criticality: rec.criticality || "Tier 2",
            lifecycle: rec.lifecycle || "active",
            environment: rec.environment || "production",
            region: rec.region || "us-east-1",
            vpcName: rec.vpcName || "main-vpc",
            subnetTier: rec.subnetTier || "app",
            database: rec.database || "",
            runtime: rec.runtime || "",
            slaTarget: rec.slaTarget || "",
            tags: Array.isArray(rec.tags) ? rec.tags : [effectiveFormat],
            source: rec.source || "csv",
            sourceRef: rec.sourceRef || sourceLabel,
            lastSyncedAt: now,
            connections: Array.isArray(rec.connections) ? rec.connections : [],
            linkedElementIds: Array.isArray(rec.linkedElementIds) ? rec.linkedElementIds : [],
            customFields: rec.customFields && typeof rec.customFields === "object" ? rec.customFields : {},
            rev: 1,
            createdAt: now,
            updatedAt: now
          }
        );
      }
      gov.models = Array.from(byKey.values());
      await saveServerSchemaGovernance(dataDir2, gov);
    }
    return { ok: true, payload: { committed: Boolean(args.commit), parsedCount: records.length, preview, totalModels: gov.models.length } };
  }
  if (toolName === "eraserbot_run_monitor") {
    const repo = safeString(args.repo, 200);
    if (!repo) return { ok: false, code: -32602, message: "repo is required." };
    const result = await runEraserbotPipeline({
      repo,
      prNumber: typeof args.prNumber === "number" ? args.prNumber : void 0,
      branch: safeString(args.branch, 120) || void 0,
      unifiedDiff: typeof args.unifiedDiff === "string" ? args.unifiedDiff : void 0,
      changedFiles: Array.isArray(args.changedFiles) ? args.changedFiles.map((f) => safeString(f, 200)).filter(Boolean) : void 0,
      saveToGit: Boolean(args.saveToGit),
      githubToken: process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN
    });
    return { ok: true, payload: result };
  }
  if (toolName === "schema_create_monitor") {
    const name = safeString(args.name, 120);
    const repo = safeString(args.repo, 200);
    const prompt = safeString(args.prompt, 2e3);
    if (!name || !repo) {
      return { ok: false, code: -32602, message: "name and repo are required." };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const paths = Array.isArray(args.paths) ? args.paths.map((p) => safeString(p, 200)).filter(Boolean).slice(0, 20) : [];
    const record = {
      id: `mon_${crypto4.randomBytes(6).toString("hex")}`,
      name,
      repo,
      prompt: prompt || "Map architecture from repository.",
      paths,
      saveToGit: Boolean(args.saveToGit),
      active: true,
      createdAt: now,
      updatedAt: now
    };
    const store = await loadSchemaPlatformStore(dataDir2);
    store.monitors = [record, ...store.monitors];
    await saveSchemaPlatformStore(dataDir2, store);
    return { ok: true, payload: record };
  }
  if (toolName === "list_models") {
    const gov = await loadServerSchemaGovernance(dataDir2);
    const kindFilter = safeString(args.kind, 40).toLowerCase();
    const regionFilter = safeString(args.region, 60).toLowerCase();
    const models = gov.models.filter((m) => {
      if (kindFilter && m.kind.toLowerCase() !== kindFilter) return false;
      if (regionFilter && m.region.toLowerCase() !== regionFilter) return false;
      return true;
    });
    return { ok: true, payload: { count: models.length, models } };
  }
  if (toolName === "get_model") {
    const key = safeString(args.key, 120);
    if (!key) return { ok: false, code: -32602, message: "key is required." };
    const gov = await loadServerSchemaGovernance(dataDir2);
    const found = gov.models.find((m) => m.key === key || m.id === key);
    if (!found) return { ok: false, code: -32004, message: `Model not found: ${key}` };
    return { ok: true, payload: found };
  }
  if (toolName === "upsert_model") {
    const name = safeString(args.name, 140);
    if (!name) return { ok: false, code: -32602, message: "name is required." };
    const key = safeString(args.key, 120) || slugifyModelKey(name);
    const gov = await loadServerSchemaGovernance(dataDir2);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const existingIdx = gov.models.findIndex((m) => m.key === key);
    const rawKind = safeString(args.kind, 40);
    const kind = VALID_MODEL_KINDS.has(rawKind) ? rawKind : "Service";
    const rawTier = safeString(args.subnetTier, 20);
    const subnetTier = ["edge", "public", "app", "data", "isolated", "none"].includes(rawTier) ? rawTier : "app";
    let saved;
    if (existingIdx >= 0) {
      const prev = gov.models[existingIdx];
      saved = {
        ...prev,
        name,
        kind: args.kind !== void 0 ? kind : prev.kind,
        owner: args.owner !== void 0 ? safeString(args.owner, 100) : prev.owner,
        description: args.description !== void 0 ? safeString(args.description, 1e3) : prev.description,
        region: args.region !== void 0 ? safeString(args.region, 60) : prev.region,
        vpcName: args.vpcName !== void 0 ? safeString(args.vpcName, 100) : prev.vpcName,
        subnetTier: args.subnetTier !== void 0 ? subnetTier : prev.subnetTier,
        runtime: args.runtime !== void 0 ? safeString(args.runtime, 120) : prev.runtime,
        database: args.database !== void 0 ? safeString(args.database, 120) : prev.database,
        rev: prev.rev + 1,
        updatedAt: now
      };
      gov.models[existingIdx] = saved;
    } else {
      saved = {
        id: `mod_${crypto4.randomBytes(6).toString("hex")}`,
        key,
        name,
        kind,
        systemGroup: safeString(args.systemGroup, 100) || "Core Platform",
        description: safeString(args.description, 1e3) || "",
        owner: safeString(args.owner, 100) || "Unassigned",
        capability: safeString(args.capability, 100) || "",
        criticality: "Tier 2",
        lifecycle: "active",
        environment: "production",
        region: safeString(args.region, 60) || "us-east-1",
        vpcName: safeString(args.vpcName, 100) || "main-vpc",
        subnetTier,
        database: safeString(args.database, 120) || "",
        runtime: safeString(args.runtime, 120) || "",
        slaTarget: safeString(args.slaTarget, 40) || "",
        tags: ["mcp"],
        source: "manual",
        sourceRef: "mcp://upsert_model",
        lastSyncedAt: now,
        connections: [],
        linkedElementIds: [],
        customFields: {},
        rev: 1,
        createdAt: now,
        updatedAt: now
      };
      gov.models = [saved, ...gov.models];
    }
    await saveServerSchemaGovernance(dataDir2, gov);
    return { ok: true, payload: { model: saved, created: existingIdx === -1 } };
  }
  if (toolName === "list_rules") {
    const gov = await loadServerSchemaGovernance(dataDir2);
    const rules = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
    return { ok: true, payload: { count: rules.length, rules } };
  }
  if (toolName === "list_proposals") {
    const gov = await loadServerSchemaGovernance(dataDir2);
    return { ok: true, payload: { count: gov.proposals.length, proposals: gov.proposals } };
  }
  if (toolName === "draft_proposal") {
    const title = safeString(args.title, 140);
    if (!title) return { ok: false, code: -32602, message: "title is required." };
    const gov = await loadServerSchemaGovernance(dataDir2);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const targetModels = Array.isArray(args.targetModels) && args.targetModels.length > 0 ? args.targetModels : gov.models;
    const bomDelta = computeProposalBomDelta(gov.models, targetModels);
    const appliedRuleCodes = Array.isArray(args.appliedRuleCodes) ? args.appliedRuleCodes.map((c) => safeString(c, 40)).filter(Boolean) : [];
    const proposal = {
      id: `prop_${crypto4.randomBytes(6).toString("hex")}`,
      title,
      summary: safeString(args.summary, 600) || `Draft proposal for ${title}`,
      status: "draft",
      authorType: "mcp_agent",
      authorName: "MCP Agent",
      baseRevision: gov.models.reduce((max, m) => Math.max(max, m.rev || 1), 1),
      planMarkdown: safeString(args.planMarkdown, 8e3) || `## ${title}

${safeString(args.summary, 600)}`,
      appliedRuleCodes,
      bomDelta,
      targetModels,
      requiredApprovals: 1,
      reviewerDecisions: [],
      latestRunVersion: null,
      createdAt: now,
      updatedAt: now
    };
    gov.proposals = [proposal, ...gov.proposals];
    await saveServerSchemaGovernance(dataDir2, gov);
    return { ok: true, payload: proposal };
  }
  if (toolName === "get_bill_of_materials") {
    const proposalId = safeString(args.proposalId, 80);
    if (!proposalId) return { ok: false, code: -32602, message: "proposalId is required." };
    const gov = await loadServerSchemaGovernance(dataDir2);
    const proposal = gov.proposals.find((p) => p.id === proposalId);
    if (!proposal) return { ok: false, code: -32004, message: `Proposal not found: ${proposalId}` };
    const bom = proposal.bomDelta?.length ? proposal.bomDelta : computeProposalBomDelta(gov.models, proposal.targetModels || gov.models);
    return {
      ok: true,
      payload: {
        proposalId: proposal.id,
        title: proposal.title,
        added: bom.filter((i) => i.change === "added").length,
        modified: bom.filter((i) => i.change === "modified").length,
        removed: bom.filter((i) => i.change === "removed").length,
        items: bom
      }
    };
  }
  if (toolName === "run_review_agent") {
    const gov = await loadServerSchemaGovernance(dataDir2);
    const proposalId = safeString(args.proposalId, 80);
    const proposal = proposalId ? gov.proposals.find((p) => p.id === proposalId) : void 0;
    if (proposalId && !proposal) {
      return { ok: false, code: -32004, message: `Proposal not found: ${proposalId}` };
    }
    const targetModels = proposal?.targetModels?.length ? proposal.targetModels : gov.models;
    const rules = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
    const findings = evaluateGovernanceRules(targetModels, rules);
    const summary = computeReviewCategorySummary(findings, false);
    const mustFixCount = findings.filter((f) => f.severity === "must_fix").length;
    return {
      ok: true,
      payload: {
        proposalId: proposal?.id || null,
        evaluatedModels: targetModels.length,
        evaluatedRules: rules.length,
        mustFixCount,
        optionalCount: findings.length - mustFixCount,
        status: mustFixCount > 0 ? "changes_requested" : "approved",
        categorySummary: summary,
        findings
      }
    };
  }
  return { ok: false, code: -32601, message: `Unsupported MCP tool: ${toolName || "unknown"}` };
}
function registerSchemaPlatformRoutes(app, opts) {
  const { dataDir: dataDir2, requireAuth, mountMcp = true } = opts;
  app.get("/api/schema/status", requireAuth("read"), async (_req, res) => {
    try {
      const [platform, gov] = await Promise.all([
        loadSchemaPlatformStore(dataDir2),
        loadServerSchemaGovernance(dataDir2)
      ]);
      res.json({
        ok: true,
        counts: {
          monitors: platform.monitors.length,
          activeMonitors: platform.monitors.filter((m) => m.active).length,
          tokens: platform.tokens.length,
          webhookRuns: platform.runs.length,
          models: gov.models.length,
          rules: gov.rules.length,
          proposals: gov.proposals.length
        },
        githubOAuthConfigured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
        githubWebhookSecretConfigured: Boolean(process.env.GITHUB_WEBHOOK_SECRET),
        githubAppTokenConfigured: Boolean(process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN),
        env: {
          githubOAuthConfigured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
          githubWebhookSecretConfigured: Boolean(process.env.GITHUB_WEBHOOK_SECRET),
          githubAppTokenConfigured: Boolean(process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN),
          notionOAuthConfigured: Boolean(process.env.NOTION_CLIENT_ID && process.env.NOTION_CLIENT_SECRET),
          confluenceOAuthConfigured: Boolean(process.env.CONFLUENCE_CLIENT_ID && process.env.CONFLUENCE_CLIENT_SECRET)
        },
        lastRun: platform.runs[0] || null
      });
    } catch {
      res.status(500).json({ error: "Unable to load Schema backend status." });
    }
  });
  app.get("/api/schema/monitors/runs", requireAuth("read"), async (_req, res) => {
    try {
      const store = await loadSchemaPlatformStore(dataDir2);
      res.json({ ok: true, runs: store.runs });
    } catch {
      res.status(500).json({ error: "Unable to load monitor runs." });
    }
  });
  app.get("/api/schema/monitors", requireAuth("read"), async (_req, res) => {
    try {
      const store = await loadSchemaPlatformStore(dataDir2);
      res.json({ ok: true, monitors: store.monitors });
    } catch {
      res.status(500).json({ error: "Unable to load monitors." });
    }
  });
  app.post("/api/schema/monitors", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const name = safeString(body.name, 120);
      const repo = safeString(body.repo, 200);
      const prompt = safeString(body.prompt, 2e3);
      if (!name || !repo) {
        res.status(400).json({ error: "Monitor name and repository are required." });
        return;
      }
      const paths = Array.isArray(body.paths) ? body.paths.map((p) => safeString(p, 200)).filter(Boolean).slice(0, 20) : [];
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const record = {
        id: `mon_${crypto4.randomBytes(6).toString("hex")}`,
        name,
        repo,
        prompt: prompt || "Map production VPC, ingress, API services, and primary databases.",
        paths,
        saveToGit: Boolean(body.saveToGit),
        active: true,
        createdAt: now,
        updatedAt: now
      };
      const store = await loadSchemaPlatformStore(dataDir2);
      store.monitors = [record, ...store.monitors];
      await saveSchemaPlatformStore(dataDir2, store);
      res.status(201).json({ ok: true, monitor: record });
    } catch {
      res.status(500).json({ error: "Unable to create monitor." });
    }
  });
  app.patch("/api/schema/monitors/:id", requireAuth("read-write"), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const store = await loadSchemaPlatformStore(dataDir2);
      const idx = store.monitors.findIndex((m) => m.id === id);
      if (idx === -1) {
        res.status(404).json({ error: "Monitor not found." });
        return;
      }
      const prev = store.monitors[idx];
      const updated = {
        ...prev,
        name: body.name !== void 0 ? safeString(body.name, 120) || prev.name : prev.name,
        repo: body.repo !== void 0 ? safeString(body.repo, 200) || prev.repo : prev.repo,
        prompt: body.prompt !== void 0 ? safeString(body.prompt, 2e3) || prev.prompt : prev.prompt,
        saveToGit: typeof body.saveToGit === "boolean" ? body.saveToGit : prev.saveToGit,
        active: typeof body.active === "boolean" ? body.active : prev.active,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      store.monitors[idx] = updated;
      await saveSchemaPlatformStore(dataDir2, store);
      res.json({ ok: true, monitor: updated });
    } catch {
      res.status(500).json({ error: "Unable to update monitor." });
    }
  });
  app.delete("/api/schema/monitors/:id", requireAuth("read-write"), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const store = await loadSchemaPlatformStore(dataDir2);
      const next = store.monitors.filter((m) => m.id !== id);
      if (next.length === store.monitors.length) {
        res.status(404).json({ error: "Monitor not found." });
        return;
      }
      store.monitors = next;
      await saveSchemaPlatformStore(dataDir2, store);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Unable to delete monitor." });
    }
  });
  app.post("/api/schema/monitors/:id/run", requireAuth("read-write"), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const store = await loadSchemaPlatformStore(dataDir2);
      const monitor = store.monitors.find((m) => m.id === id);
      if (!monitor) {
        res.status(404).json({ ok: false, error: "Monitor not found." });
        return;
      }
      const result = await runEraserbotPipeline({
        repo: monitor.repo,
        prNumber: typeof body.prNumber === "number" ? body.prNumber : void 0,
        branch: safeString(body.branch, 120) || void 0,
        title: monitor.name,
        unifiedDiff: typeof body.unifiedDiff === "string" ? body.unifiedDiff.slice(0, 25e4) : void 0,
        changedFiles: Array.isArray(body.changedFiles) ? body.changedFiles.map((f) => safeString(f, 200)).filter(Boolean).slice(0, 100) : void 0,
        saveToGit: typeof body.saveToGit === "boolean" ? body.saveToGit : monitor.saveToGit,
        githubToken: process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN
      });
      await withPlatformStoreLock(dataDir2, async () => {
        const fresh = await loadSchemaPlatformStore(dataDir2);
        const idx = fresh.monitors.findIndex((m) => m.id === id);
        if (idx >= 0) {
          fresh.monitors[idx] = {
            ...fresh.monitors[idx],
            lastRunAt: (/* @__PURE__ */ new Date()).toISOString(),
            lastStatus: result.entities.length > 0 ? "updated" : "no_arch_change",
            ...result.prNumber ? { lastPrNumber: result.prNumber } : {}
          };
        }
        fresh.runs = [
          {
            id: `run_${crypto4.randomBytes(6).toString("hex")}`,
            deliveryId: `manual_${Date.now()}`,
            repo: monitor.repo,
            event: result.mode === "live-github" ? "manual_pr_fetch" : "manual_dry_run",
            prNumber: result.prNumber,
            changedFilesCount: result.filesAnalyzed,
            matchedMonitors: result.entities.length > 0 ? 1 : 0,
            commentPosted: false,
            signatureVerified: result.mode === "live-github",
            timestamp: (/* @__PURE__ */ new Date()).toISOString()
          },
          ...fresh.runs || []
        ].slice(0, 100);
        await saveSchemaPlatformStore(dataDir2, fresh);
      });
      res.json({ ok: true, result });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Pipeline run failed." });
    }
  });
  app.get("/api/schema/tokens", requireAuth("read"), async (_req, res) => {
    try {
      const store = await loadSchemaPlatformStore(dataDir2);
      res.json({
        ok: true,
        tokens: store.tokens.map(({ id, label, prefix, scope, expiresAt, lastUsedAt, createdAt }) => ({
          id,
          label,
          prefix,
          scope: scope || "read-write",
          expiresAt: expiresAt || null,
          lastUsedAt: lastUsedAt || null,
          createdAt
        }))
      });
    } catch {
      res.status(500).json({ error: "Unable to load API tokens." });
    }
  });
  app.post("/api/schema/tokens", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const label = safeString(body.label, 80) || "CI / Diagramming Token";
      const secret = `cs_${crypto4.randomBytes(24).toString("base64url")}`;
      const prefix = secret.slice(0, 10);
      const rawScope = safeString(body.scope, 20);
      const scope = rawScope === "read" || rawScope === "admin" ? rawScope : "read-write";
      const expiresInDays = Number(body.expiresInDays);
      const expiresAt = Number.isFinite(expiresInDays) && expiresInDays > 0 && expiresInDays <= 365 ? new Date(Date.now() + expiresInDays * 864e5).toISOString() : void 0;
      const record = {
        id: `tok_${crypto4.randomBytes(6).toString("hex")}`,
        label,
        prefix,
        tokenHash: hashToken(secret),
        scope,
        expiresAt,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await withPlatformStoreLock(dataDir2, async () => {
        const store = await loadSchemaPlatformStore(dataDir2);
        store.tokens = [record, ...store.tokens];
        await saveSchemaPlatformStore(dataDir2, store);
      });
      res.status(201).json({
        ok: true,
        token: {
          id: record.id,
          label: record.label,
          prefix: record.prefix,
          scope: record.scope,
          expiresAt: record.expiresAt || null,
          createdAt: record.createdAt
        },
        secret
      });
    } catch {
      res.status(500).json({ error: "Unable to create API token." });
    }
  });
  app.delete("/api/schema/tokens/:id", requireAuth("read-write"), async (req, res) => {
    try {
      const id = safeString(req.params.id, 64);
      const store = await loadSchemaPlatformStore(dataDir2);
      const next = store.tokens.filter((t) => t.id !== id);
      if (next.length === store.tokens.length) {
        res.status(404).json({ error: "Token not found." });
        return;
      }
      store.tokens = next;
      await saveSchemaPlatformStore(dataDir2, store);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Unable to revoke API token." });
    }
  });
  app.post("/api/schema/models/import", requireAuth("read-write"), async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const rawFormatInput = safeString(body.format, 20).toLowerCase();
      const sourceLabel = safeString(body.sourceLabel, 120) || `import.${rawFormatInput || "json"}`;
      const rawContent = typeof body.content === "string" ? body.content.slice(0, 25e4) : "";
      const commit = Boolean(body.commit);
      let effectiveFormat = "json";
      let effectiveContent = rawContent;
      if (rawFormatInput === "yaml" || rawFormatInput === "yml") {
        effectiveFormat = "json";
        effectiveContent = parseYamlModelsToJson(rawContent);
      } else if (VALID_IMPORT_FORMATS.has(rawFormatInput)) {
        effectiveFormat = rawFormatInput;
      } else {
        res.status(400).json({ ok: false, error: `Unsupported import format: ${rawFormatInput || "missing"}` });
        return;
      }
      if (!rawContent.trim()) {
        res.status(400).json({ ok: false, error: "Import content cannot be empty." });
        return;
      }
      const gov = await loadServerSchemaGovernance(dataDir2);
      const { records, warnings } = parseSchemaImportToModels(effectiveContent, effectiveFormat, sourceLabel);
      const preview = computeImportDiffPreview(gov.models, records, effectiveFormat, sourceLabel, warnings);
      let importedCount = 0;
      if (commit && records.length > 0) {
        const byKey = new Map(gov.models.map((m) => [m.key, m]));
        const now = (/* @__PURE__ */ new Date()).toISOString();
        for (const rec of records) {
          const recKey = rec.key || slugifyModelKey(rec.name || "model");
          const prev = byKey.get(recKey);
          if (prev) {
            byKey.set(recKey, {
              ...prev,
              ...rec,
              key: recKey,
              id: prev.id,
              rev: prev.rev + 1,
              createdAt: prev.createdAt,
              updatedAt: now,
              lastSyncedAt: now
            });
          } else {
            const normalized = {
              id: rec.id || `mod_${crypto4.randomBytes(6).toString("hex")}`,
              key: recKey,
              name: rec.name || recKey,
              kind: rec.kind || "Component",
              systemGroup: rec.systemGroup || "Imported",
              description: rec.description || "",
              owner: rec.owner || "Unassigned",
              capability: rec.capability || "",
              criticality: rec.criticality || "Tier 2",
              lifecycle: rec.lifecycle || "active",
              environment: rec.environment || "production",
              region: rec.region || "us-east-1",
              vpcName: rec.vpcName || "main-vpc",
              subnetTier: rec.subnetTier || "app",
              database: rec.database || "",
              runtime: rec.runtime || "",
              slaTarget: rec.slaTarget || "",
              tags: Array.isArray(rec.tags) ? rec.tags : [effectiveFormat],
              source: rec.source || "csv",
              sourceRef: rec.sourceRef || sourceLabel,
              lastSyncedAt: now,
              connections: Array.isArray(rec.connections) ? rec.connections : [],
              linkedElementIds: Array.isArray(rec.linkedElementIds) ? rec.linkedElementIds : [],
              customFields: rec.customFields && typeof rec.customFields === "object" ? rec.customFields : {},
              rev: 1,
              createdAt: now,
              updatedAt: now
            };
            byKey.set(recKey, normalized);
          }
          importedCount += 1;
        }
        gov.models = Array.from(byKey.values());
        await saveServerSchemaGovernance(dataDir2, gov);
      }
      res.json({
        ok: true,
        committed: commit,
        importedCount,
        totalModels: gov.models.length,
        preview,
        records
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : "Unable to import models."
      });
    }
  });
  const mcpPaths = mountMcp ? ["/api/mcp", "/api/schema/mcp"] : ["/api/schema/mcp"];
  app.get(mcpPaths, (_req, res) => {
    res.json({
      ok: true,
      name: "calque-schema-mcp",
      version: "1.0.0",
      transport: "http",
      protocolVersion: "2024-11-05",
      tools: PLATFORM_MCP_TOOLS
    });
  });
  app.post(mcpPaths, requireAuth("read"), async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const method = safeString(body.method, 64);
    const id = body.id ?? null;
    if (method === "initialize") {
      res.json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "calque-schema-mcp", version: "1.0.0" }
        }
      });
      return;
    }
    if (method === "tools/list") {
      res.json({
        jsonrpc: "2.0",
        id,
        result: { tools: PLATFORM_MCP_TOOLS }
      });
      return;
    }
    if (method === "tools/call") {
      const params = body.params && typeof body.params === "object" ? body.params : {};
      const toolName = safeString(params.name, 80);
      const args = params.arguments && typeof params.arguments === "object" ? params.arguments : {};
      try {
        const outcome = await executeSchemaMcpTool(dataDir2, toolName, args);
        if (!outcome.ok) {
          res.json({
            jsonrpc: "2.0",
            id,
            error: { code: outcome.code, message: outcome.message }
          });
          return;
        }
        res.json({
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(outcome.payload, null, 2) }]
          }
        });
      } catch (err) {
        res.json({
          jsonrpc: "2.0",
          id,
          error: { code: -32603, message: err instanceof Error ? err.message : "Internal MCP execution error." }
        });
      }
      return;
    }
    res.status(400).json({
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: `Unsupported MCP method: ${method || "missing"}` }
    });
  });
  app.post("/api/schema/monitors/test", requireAuth("read"), async (req, res) => {
    try {
      const changedFiles = Array.isArray(req.body?.changedFiles) ? req.body.changedFiles.map((f) => safeString(f, 300)).filter(Boolean) : [];
      const repoFilter = safeString(req.body?.repo, 200).toLowerCase();
      const store = await loadSchemaPlatformStore(dataDir2);
      const matches = store.monitors.filter((m) => m.active && (!repoFilter || m.repo.toLowerCase() === repoFilter)).filter((m) => matchMonitorPaths(m.paths, changedFiles)).map((m) => ({ id: m.id, name: m.name, repo: m.repo, paths: m.paths, saveToGit: m.saveToGit }));
      res.json({ ok: true, changedFiles, matchedCount: matches.length, matches });
    } catch {
      res.status(500).json({ error: "Unable to test monitor paths." });
    }
  });
  app.post(["/api/webhooks/github", "/api/webhooks/github/eraserbot"], async (req, res) => {
    try {
      const secret = process.env.GITHUB_WEBHOOK_SECRET || "";
      const raw = typeof req.rawBody === "string" ? req.rawBody : JSON.stringify(req.body || {});
      if (secret) {
        const sig = req.header("x-hub-signature-256");
        if (!verifyGitHubSignature(raw, sig, secret)) {
          res.status(401).json({ error: "Invalid webhook signature." });
          return;
        }
      }
      const deliveryId = safeString(req.header("x-github-delivery"), 100) || void 0;
      const eventName = safeString(req.header("x-github-event"), 60) || "pull_request";
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const repoObj = body.repository && typeof body.repository === "object" ? body.repository : {};
      const repoFull = safeString(repoObj.full_name, 200);
      const prObj = body.pull_request && typeof body.pull_request === "object" ? body.pull_request : {};
      const prNumber = typeof prObj.number === "number" ? prObj.number : void 0;
      const fileSet = /* @__PURE__ */ new Set();
      if (Array.isArray(body.changed_files)) {
        for (const f of body.changed_files) {
          const s = safeString(f, 300);
          if (s) fileSet.add(s);
        }
      }
      const pushCommitSources = [];
      if (body.head_commit && typeof body.head_commit === "object") {
        pushCommitSources.push(body.head_commit);
      }
      if (Array.isArray(body.commits)) {
        for (const c of body.commits) {
          if (c && typeof c === "object") pushCommitSources.push(c);
        }
      }
      for (const c of pushCommitSources) {
        for (const field of ["added", "modified", "removed"]) {
          const arr = c[field];
          if (Array.isArray(arr)) {
            for (const f of arr) {
              const s = safeString(f, 300);
              if (s) fileSet.add(s);
            }
          }
        }
      }
      const changedFiles = Array.from(fileSet);
      const outcome = await withPlatformStoreLock(dataDir2, async () => {
        const store = await loadSchemaPlatformStore(dataDir2);
        if (deliveryId && store.seenDeliveries.includes(deliveryId)) {
          return { duplicate: true, matched: [] };
        }
        const matched = [];
        const now = (/* @__PURE__ */ new Date()).toISOString();
        store.monitors = store.monitors.map((m) => {
          if (!m.active) return m;
          const repoMatches = !repoFull || m.repo.toLowerCase() === repoFull.toLowerCase();
          if (!repoMatches) return m;
          const pathMatches = matchMonitorPaths(m.paths, changedFiles.length ? changedFiles : ["*"]);
          if (!pathMatches && changedFiles.length > 0) return m;
          const updated = {
            ...m,
            lastRunAt: now,
            lastStatus: changedFiles.length > 0 ? "updated" : "no_arch_change",
            lastPrNumber: prNumber,
            updatedAt: now
          };
          matched.push(updated);
          return updated;
        });
        if (deliveryId) {
          store.seenDeliveries = [deliveryId, ...store.seenDeliveries].slice(0, 200);
        }
        const runRecord = {
          id: `run_${crypto4.randomBytes(6).toString("hex")}`,
          deliveryId,
          event: eventName,
          repo: repoFull || "unknown",
          prNumber,
          changedFilesCount: changedFiles.length,
          matchedMonitors: matched.length,
          signatureVerified: Boolean(secret),
          commentPosted: false,
          timestamp: now
        };
        store.runs = [runRecord, ...store.runs].slice(0, 100);
        await saveSchemaPlatformStore(dataDir2, store);
        return { duplicate: false, matched, runId: runRecord.id };
      });
      if (outcome.duplicate) {
        res.json({ ok: true, duplicate: true, matchedMonitors: 0 });
        return;
      }
      const commentBody = outcome.matched.length === 0 ? "No active Schema monitors matched this Pull Request." : [
        "### Calque Schema Bot Update",
        `Matched **${outcome.matched.length}** architecture monitor(s)${prNumber ? ` on PR #${prNumber}` : ""}:`,
        ...outcome.matched.map((m) => `- **${m.name}** (\`${m.repo}\`) \u2014 status: \`${m.lastStatus}\``)
      ].join("\n");
      const prCommentResult = outcome.matched.length > 0 && prNumber ? await postGitHubPrComment(
        repoFull,
        prNumber,
        commentBody,
        process.env.GITHUB_APP_TOKEN || process.env.GITHUB_TOKEN
      ) : { posted: false, reason: outcome.matched.length === 0 ? "No matching monitors" : "No PR number" };
      if (prCommentResult.posted && outcome.runId) {
        await withPlatformStoreLock(dataDir2, async () => {
          const store = await loadSchemaPlatformStore(dataDir2);
          const target = store.runs.find((r) => r.id === outcome.runId);
          if (target) {
            target.commentPosted = true;
            await saveSchemaPlatformStore(dataDir2, store);
          }
        });
      }
      res.json({
        ok: true,
        duplicate: false,
        runId: outcome.runId,
        matchedMonitors: outcome.matched.length,
        signatureVerified: Boolean(secret),
        commentBody,
        commentPosted: prCommentResult.posted,
        commentPostReason: prCommentResult.reason,
        commentUrl: prCommentResult.commentUrl
      });
    } catch {
      res.status(500).json({ error: "Unable to process GitHub webhook." });
    }
  });
  const cleanSceneKey = (raw) => raw.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 120);
  app.get("/api/schema/versions/:sceneId", requireAuth("read"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    if (!sceneId) {
      res.status(400).json({ ok: false, error: "Valid sceneId is required." });
      return;
    }
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const list = storage2.get("schema_versions", sceneId) || [];
    res.json({
      ok: true,
      sceneId,
      versions: list.map(({ elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta }) => meta)
    });
  });
  app.post("/api/schema/versions/:sceneId", requireAuth("read-write"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    if (!sceneId) {
      res.status(400).json({ ok: false, error: "Valid sceneId is required." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const elements = Array.isArray(body.elements) ? body.elements.slice(0, 2e3) : [];
    const label = safeString(body.label, 120) || "Checkpoint";
    const author = safeString(body.author, 80) || "Schema User";
    const proposalMarkdown = typeof body.proposalMarkdown === "string" ? body.proposalMarkdown.slice(0, 2e5) : "";
    const architectureDsl = typeof body.architectureDsl === "string" ? body.architectureDsl.slice(0, 12e4) : "";
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const created = storage2.transaction(() => {
      const existing = storage2.get("schema_versions", sceneId) || [];
      const nextRev = existing.reduce((max, v) => Math.max(max, v.rev || 0), 0) + 1;
      const rec = {
        id: `ver_${crypto4.randomBytes(6).toString("hex")}`,
        sceneId,
        rev: nextRev,
        label,
        author,
        elementCount: elements.length,
        elements,
        proposalMarkdown,
        architectureDsl,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      storage2.set("schema_versions", sceneId, [rec, ...existing].slice(0, 100));
      return rec;
    });
    const { elements: _e, proposalMarkdown: _m, architectureDsl: _d, ...meta } = created;
    res.status(201).json({ ok: true, version: meta });
  });
  app.get("/api/schema/versions/:sceneId/:versionId", requireAuth("read"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    const versionId = safeString(req.params.versionId, 64);
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const list = storage2.get("schema_versions", sceneId) || [];
    const found = list.find((v) => v.id === versionId);
    if (!found) {
      res.status(404).json({ ok: false, error: "Version snapshot not found." });
      return;
    }
    res.json({ ok: true, version: found });
  });
  app.get("/api/schema/versions/:sceneId/:fromId/diff/:toId", requireAuth("read"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    const fromId = safeString(req.params.fromId, 64);
    const toId = safeString(req.params.toId, 64);
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const list = storage2.get("schema_versions", sceneId) || [];
    const fromVer = list.find((v) => v.id === fromId);
    const toVer = list.find((v) => v.id === toId);
    if (!fromVer || !toVer) {
      res.status(404).json({ ok: false, error: "One or both version snapshots not found." });
      return;
    }
    const fromMap = new Map(fromVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
    const toMap = new Map(toVer.elements.map((e) => [String(e.id || ""), JSON.stringify(e)]));
    let added = 0;
    let removed = 0;
    let changed = 0;
    for (const [id, raw] of toMap.entries()) {
      if (!fromMap.has(id)) added += 1;
      else if (fromMap.get(id) !== raw) changed += 1;
    }
    for (const id of fromMap.keys()) {
      if (!toMap.has(id)) removed += 1;
    }
    res.json({
      ok: true,
      fromRev: fromVer.rev,
      toRev: toVer.rev,
      addedCount: added,
      removedCount: removed,
      changedCount: changed,
      markdownChanged: fromVer.proposalMarkdown !== toVer.proposalMarkdown,
      dslChanged: fromVer.architectureDsl !== toVer.architectureDsl
    });
  });
  app.delete("/api/schema/versions/:sceneId/:versionId", requireAuth("read-write"), (req, res) => {
    const sceneId = cleanSceneKey(String(req.params.sceneId || ""));
    const versionId = safeString(req.params.versionId, 64);
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const deleted = storage2.transaction(() => {
      const list = storage2.get("schema_versions", sceneId) || [];
      const next = list.filter((v) => v.id !== versionId);
      if (next.length === list.length) return false;
      storage2.set("schema_versions", sceneId, next);
      return true;
    });
    if (!deleted) {
      res.status(404).json({ ok: false, error: "Version snapshot not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.get("/api/schema/chats", requireAuth("read"), (_req, res) => {
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const rows = storage2.list("schema_chats");
    res.json({ ok: true, chats: rows.map((r) => r.value) });
  });
  app.post("/api/schema/chats", requireAuth("read-write"), (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    const id = safeString(body.id, 64) || `chat_${crypto4.randomBytes(6).toString("hex")}`;
    const existing = storage2.get("schema_chats", id);
    const role = body.role === "assistant" ? "assistant" : "user";
    const text = safeString(body.text, 8e3);
    if (!text) {
      res.status(400).json({ ok: false, error: 'Message "text" is required.' });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const thread = {
      id,
      title: safeString(body.title, 120) || existing?.title || text.slice(0, 60),
      sceneId: safeString(body.sceneId, 120) || existing?.sceneId,
      messages: [
        ...existing?.messages || [],
        { role, text, createdAt: now }
      ].slice(-100),
      updatedAt: now
    };
    storage2.set("schema_chats", id, thread);
    res.status(existing ? 200 : 201).json({ ok: true, chat: thread });
  });
  app.delete("/api/schema/chats/:id", requireAuth("read-write"), (req, res) => {
    const id = safeString(req.params.id, 64);
    const storage2 = getStorageAdapter({ dataDir: dataDir2 });
    if (!storage2.delete("schema_chats", id)) {
      res.status(404).json({ ok: false, error: "Chat thread not found." });
      return;
    }
    res.json({ ok: true });
  });
}

// server/routes/phase2DiagramRoutes.ts
import crypto5 from "node:crypto";
import fs4 from "node:fs/promises";
import path6 from "node:path";

// src/utils/serverAtomicWrite.ts
import fs3 from "node:fs/promises";
import path5 from "node:path";
async function safeAtomicWriteFile(targetPath, data, mode = 384) {
  await fs3.mkdir(path5.dirname(targetPath), { recursive: true, mode: 448 });
  const tmpPath = `${targetPath}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  const writeOpts = typeof data === "string" ? { encoding: "utf-8", mode } : { mode };
  try {
    await fs3.writeFile(tmpPath, data, writeOpts);
    try {
      await fs3.rename(tmpPath, targetPath);
    } catch (renameErr) {
      const code = renameErr?.code;
      if (code === "ENOSPC") {
        throw renameErr;
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
      try {
        await fs3.rename(tmpPath, targetPath);
      } catch {
        await fs3.writeFile(targetPath, data, writeOpts);
      }
    }
    await fs3.chmod(targetPath, mode).catch(() => void 0);
  } finally {
    await fs3.unlink(tmpPath).catch(() => void 0);
  }
}

// packages/icons/src/manifestExtra.ts
var ext = (id, name, category, tags, accentColor, bodySvg, isMonochrome = false) => ({
  id,
  name,
  category,
  tags,
  isMonochrome,
  hasDarkVariant: false,
  viewBox: "0 0 24 24",
  bodySvg,
  accentColor
});
var box = (color, inner) => `<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="${color}18" stroke="${color}" stroke-width="1.5"/>${inner}`;
var badge = (color, label, fs5 = 7.2) => `<rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="${color}18" stroke="${color}" stroke-width="1.5"/><text x="12" y="14.6" text-anchor="middle" font-size="${fs5}" font-weight="700" fill="${color}" font-family="ui-sans-serif,sans-serif">${label}</text>`;
var dbIcon = (color) => `<ellipse cx="12" cy="6.5" rx="6.5" ry="2.4" fill="${color}22" stroke="${color}" stroke-width="1.6"/><path d="M5.5 6.5v11c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4v-11M5.5 12c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4" fill="none" stroke="${color}" stroke-width="1.6"/>`;
var EXTENDED_SCHEMA_ICONS = [
  // ── AWS (+24 -> 34 total) ──────────────────────────────────────────────────
  ext("aws-eks", "Amazon EKS", "aws", ["aws", "kubernetes", "k8s", "cluster"], "#ED7100", box("#ED7100", '<polygon points="12,6 17,9 17,15 12,18 7,15 7,9" fill="none" stroke="#ED7100" stroke-width="1.5"/><circle cx="12" cy="12" r="2" fill="#ED7100"/>')),
  ext("aws-ecs", "Amazon ECS", "aws", ["aws", "container", "docker", "fargate"], "#ED7100", box("#ED7100", '<rect x="7" y="7" width="4.2" height="4.2" fill="#ED7100"/><rect x="12.8" y="7" width="4.2" height="4.2" fill="#ED7100"/><rect x="7" y="12.8" width="4.2" height="4.2" fill="#ED7100"/><rect x="12.8" y="12.8" width="4.2" height="4.2" fill="#ED710055" stroke="#ED7100" stroke-width="1.1"/>')),
  ext("aws-fargate", "AWS Fargate", "aws", ["aws", "serverless", "container"], "#ED7100", badge("#ED7100", "FG", 7.5)),
  ext("aws-ecr", "Amazon ECR", "aws", ["aws", "registry", "docker", "image"], "#ED7100", badge("#ED7100", "ECR", 6.4)),
  ext("aws-sns", "Amazon SNS", "aws", ["aws", "pubsub", "topic", "notify"], "#E7157B", box("#E7157B", '<circle cx="8" cy="12" r="2" fill="#E7157B"/><circle cx="16.5" cy="7.5" r="1.7" fill="#E7157B"/><circle cx="16.5" cy="12" r="1.7" fill="#E7157B"/><circle cx="16.5" cy="16.5" r="1.7" fill="#E7157B"/><path d="M10 11l4.8-2.8M10 12h4.8M10 13l4.8 2.8" stroke="#E7157B" stroke-width="1.2"/>')),
  ext("aws-eventbridge", "EventBridge", "aws", ["aws", "event", "bus", "async"], "#E7157B", box("#E7157B", '<circle cx="12" cy="12" r="5" fill="none" stroke="#E7157B" stroke-width="1.5" stroke-dasharray="2.5 1.8"/><circle cx="12" cy="12" r="2" fill="#E7157B"/>')),
  ext("aws-kinesis", "Amazon Kinesis", "aws", ["aws", "stream", "analytics", "kafka"], "#8C4FFF", box("#8C4FFF", '<path d="M5 8c5 0 7 8 14 8M5 12h14M5 16c5 0 7-8 14-8" fill="none" stroke="#8C4FFF" stroke-width="1.4" stroke-linecap="round"/>')),
  ext("aws-route53", "Route 53", "aws", ["aws", "dns", "domain", "routing"], "#8C4FFF", badge("#8C4FFF", "R53", 6.4)),
  ext("aws-alb", "Elastic Load Balancer", "aws", ["aws", "elb", "alb", "nlb", "lb"], "#8C4FFF", box("#8C4FFF", '<circle cx="7" cy="12" r="1.8" fill="#8C4FFF"/><circle cx="17" cy="7.5" r="1.5" fill="#8C4FFF"/><circle cx="17" cy="12" r="1.5" fill="#8C4FFF"/><circle cx="17" cy="16.5" r="1.5" fill="#8C4FFF"/><path d="M8.8 11.4L15.5 8M8.8 12h6.7M8.8 12.6L15.5 16" stroke="#8C4FFF" stroke-width="1.3"/>')),
  ext("aws-kms", "AWS KMS", "aws", ["aws", "encryption", "key", "security"], "#DD344C", box("#DD344C", '<circle cx="9.5" cy="12" r="3" fill="none" stroke="#DD344C" stroke-width="1.5"/><path d="M12.5 12h6M16.5 12v2.5" stroke="#DD344C" stroke-width="1.5" stroke-linecap="round"/>')),
  ext("aws-iam", "AWS IAM", "aws", ["aws", "identity", "rbac", "role"], "#DD344C", badge("#DD344C", "IAM", 6.4)),
  ext("aws-secrets", "Secrets Manager", "aws", ["aws", "vault", "secret", "password"], "#DD344C", badge("#DD344C", "SEC", 6.4)),
  ext("aws-cognito", "Amazon Cognito", "aws", ["aws", "auth", "sso", "oauth"], "#DD344C", box("#DD344C", '<circle cx="12" cy="9" r="2.6" fill="none" stroke="#DD344C" stroke-width="1.5"/><path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" fill="none" stroke="#DD344C" stroke-width="1.5" stroke-linecap="round"/>')),
  ext("aws-cloudwatch", "CloudWatch", "aws", ["aws", "logs", "metrics", "alarm"], "#E7157B", box("#E7157B", '<path d="M5.5 15l3.2-4 3 2.5 3.3-5 3.5 5" fill="none" stroke="#E7157B" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>')),
  ext("aws-aurora", "Amazon Aurora", "aws", ["aws", "postgres", "mysql", "rds"], "#3B48CC", box("#3B48CC", '<ellipse cx="12" cy="8" rx="4.8" ry="1.8" fill="none" stroke="#3B48CC" stroke-width="1.5"/><path d="M7.2 8v8c0 1 2.1 1.8 4.8 1.8s4.8-.8 4.8-1.8V8" fill="none" stroke="#3B48CC" stroke-width="1.5"/>')),
  ext("aws-elasticache", "ElastiCache", "aws", ["aws", "redis", "memcached", "cache"], "#3B48CC", badge("#3B48CC", "EC", 7.2)),
  ext("aws-redshift", "Redshift", "aws", ["aws", "warehouse", "analytics", "olap"], "#3B48CC", badge("#3B48CC", "RS", 7.2)),
  ext("aws-opensearch", "OpenSearch", "aws", ["aws", "search", "elasticsearch", "logs"], "#3B48CC", box("#3B48CC", '<circle cx="11" cy="11" r="4" fill="none" stroke="#3B48CC" stroke-width="1.5"/><path d="M14 14l4 4" stroke="#3B48CC" stroke-width="1.6" stroke-linecap="round"/>')),
  ext("aws-step-functions", "Step Functions", "aws", ["aws", "workflow", "orchestration"], "#E7157B", badge("#E7157B", "SFN", 6.2)),
  ext("aws-efs", "Amazon EFS", "aws", ["aws", "nfs", "filesystem", "storage"], "#3F8624", badge("#3F8624", "EFS", 6.4)),
  ext("aws-ebs", "Amazon EBS", "aws", ["aws", "disk", "volume", "block"], "#3F8624", badge("#3F8624", "EBS", 6.4)),
  ext("aws-ses", "Amazon SES", "aws", ["aws", "email", "smtp", "notify"], "#DD344C", badge("#DD344C", "SES", 6.4)),
  ext("aws-sagemaker", "SageMaker", "aws", ["aws", "ml", "ai", "training"], "#01A88D", badge("#01A88D", "ML", 7.2)),
  ext("aws-bedrock", "AWS Bedrock", "aws", ["aws", "llm", "genai", "ai"], "#01A88D", badge("#01A88D", "AI", 7.6)),
  // ── AZURE (+14 -> 20 total) ────────────────────────────────────────────────
  ext("azure-vm", "Azure VM", "azure", ["azure", "vm", "compute"], "#0078D4", badge("#0078D4", "VM", 7.2)),
  ext("azure-app-service", "App Service", "azure", ["azure", "web", "paas"], "#0078D4", badge("#0078D4", "APP", 6.2)),
  ext("azure-cosmos", "Cosmos DB", "azure", ["azure", "nosql", "database"], "#0078D4", box("#0078D4", '<circle cx="12" cy="12" r="3" fill="#0078D4"/><ellipse cx="12" cy="12" rx="7" ry="2.7" transform="rotate(-25 12 12)" fill="none" stroke="#0078D4" stroke-width="1.3"/>')),
  ext("azure-service-bus", "Service Bus", "azure", ["azure", "queue", "messaging"], "#0078D4", badge("#0078D4", "BUS", 6.2)),
  ext("azure-event-hub", "Event Hubs", "azure", ["azure", "kafka", "stream"], "#0078D4", badge("#0078D4", "EVH", 6.2)),
  ext("azure-key-vault", "Key Vault", "azure", ["azure", "secret", "kms", "security"], "#0078D4", badge("#0078D4", "KV", 7.2)),
  ext("azure-apim", "API Management", "azure", ["azure", "gateway", "api"], "#0078D4", badge("#0078D4", "API", 6.2)),
  ext("azure-front-door", "Front Door", "azure", ["azure", "cdn", "waf", "edge"], "#0078D4", badge("#0078D4", "AFD", 6.2)),
  ext("azure-redis", "Cache for Redis", "azure", ["azure", "redis", "cache"], "#0078D4", badge("#0078D4", "RED", 6.2)),
  ext("azure-openai", "Azure OpenAI", "azure", ["azure", "llm", "ai", "gpt"], "#0078D4", badge("#0078D4", "OAI", 6.2)),
  ext("azure-monitor", "Azure Monitor", "azure", ["azure", "logs", "metrics", "apm"], "#0078D4", badge("#0078D4", "MON", 6.2)),
  ext("azure-acr", "Container Registry", "azure", ["azure", "docker", "registry"], "#0078D4", badge("#0078D4", "ACR", 6.2)),
  ext("azure-synapse", "Synapse Analytics", "azure", ["azure", "warehouse", "olap"], "#0078D4", badge("#0078D4", "SYN", 6.2)),
  ext("azure-app-gw", "Application Gateway", "azure", ["azure", "lb", "waf"], "#0078D4", badge("#0078D4", "AGW", 6)),
  // ── GCP (+14 -> 20 total) ──────────────────────────────────────────────────
  ext("gcp-cloud-functions", "Cloud Functions", "gcp", ["gcp", "serverless", "faas"], "#1A73E8", badge("#1A73E8", "FN", 7.2)),
  ext("gcp-compute", "Compute Engine", "gcp", ["gcp", "vm", "gce", "compute"], "#1A73E8", badge("#1A73E8", "GCE", 6.2)),
  ext("gcp-cloud-sql", "Cloud SQL", "gcp", ["gcp", "postgres", "mysql", "sql"], "#1A73E8", dbIcon("#1A73E8")),
  ext("gcp-firestore", "Firestore", "gcp", ["gcp", "nosql", "firebase", "db"], "#F59E0B", badge("#F59E0B", "FS", 7.2)),
  ext("gcp-memorystore", "Memorystore", "gcp", ["gcp", "redis", "cache"], "#1A73E8", badge("#1A73E8", "MS", 7.2)),
  ext("gcp-cloud-armor", "Cloud Armor", "gcp", ["gcp", "waf", "ddos", "security"], "#1A73E8", box("#1A73E8", '<path d="M12 6l5 2v4c0 3-2 5-5 6.3C9 17 7 15 7 12V8l5-2Z" fill="none" stroke="#1A73E8" stroke-width="1.5"/>')),
  ext("gcp-cloud-cdn", "Cloud CDN", "gcp", ["gcp", "cdn", "edge", "cache"], "#1A73E8", badge("#1A73E8", "CDN", 6.2)),
  ext("gcp-cloud-lb", "Cloud Load Balancer", "gcp", ["gcp", "lb", "ingress"], "#1A73E8", badge("#1A73E8", "LB", 7.2)),
  ext("gcp-iam", "Cloud IAM", "gcp", ["gcp", "identity", "rbac", "auth"], "#1A73E8", badge("#1A73E8", "IAM", 6.4)),
  ext("gcp-kms", "Cloud KMS", "gcp", ["gcp", "encryption", "key"], "#1A73E8", badge("#1A73E8", "KMS", 6.2)),
  ext("gcp-vertex", "Vertex AI", "gcp", ["gcp", "ai", "ml", "gemini"], "#1A73E8", badge("#1A73E8", "VTX", 6.2)),
  ext("gcp-dataflow", "Dataflow", "gcp", ["gcp", "etl", "stream", "beam"], "#1A73E8", badge("#1A73E8", "DF", 7.2)),
  ext("gcp-artifact", "Artifact Registry", "gcp", ["gcp", "docker", "registry"], "#1A73E8", badge("#1A73E8", "AR", 7.2)),
  ext("gcp-logging", "Cloud Logging", "gcp", ["gcp", "logs", "observability"], "#1A73E8", badge("#1A73E8", "LOG", 6.2)),
  // ── OCI (+6 -> 10 total) ───────────────────────────────────────────────────
  ext("oci-oke", "OCI OKE", "oci", ["oci", "kubernetes", "k8s"], "#C74634", badge("#C74634", "OKE", 6.2)),
  ext("oci-lb", "OCI Load Balancer", "oci", ["oci", "lb", "network"], "#C74634", badge("#C74634", "LB", 7.2)),
  ext("oci-waf", "OCI WAF", "oci", ["oci", "firewall", "security"], "#C74634", badge("#C74634", "WAF", 6.2)),
  ext("oci-functions", "OCI Functions", "oci", ["oci", "serverless"], "#C74634", badge("#C74634", "FN", 7.2)),
  ext("oci-streaming", "OCI Streaming", "oci", ["oci", "kafka", "events"], "#C74634", badge("#C74634", "STR", 6.2)),
  ext("oci-vault", "OCI Vault", "oci", ["oci", "kms", "secret"], "#C74634", badge("#C74634", "VLT", 6.2)),
  // ── KUBERNETES / CNCF (+12 -> 18 total) ────────────────────────────────────
  ext("k8s-statefulset", "StatefulSet", "k8s", ["k8s", "stateful", "db"], "#326CE5", badge("#326CE5", "STS", 6.2)),
  ext("k8s-daemonset", "DaemonSet", "k8s", ["k8s", "agent", "node"], "#326CE5", badge("#326CE5", "DS", 7.2)),
  ext("k8s-job", "Job / CronJob", "k8s", ["k8s", "batch", "cron"], "#326CE5", badge("#326CE5", "JOB", 6.2)),
  ext("k8s-secret", "K8s Secret", "k8s", ["k8s", "secret", "env"], "#326CE5", badge("#326CE5", "SEC", 6.2)),
  ext("k8s-namespace", "Namespace", "k8s", ["k8s", "ns", "isolation"], "#326CE5", badge("#326CE5", "NS", 7.2)),
  ext("k8s-hpa", "Autoscaler (HPA)", "k8s", ["k8s", "scale", "hpa"], "#326CE5", badge("#326CE5", "HPA", 6.2)),
  ext("k8s-helm", "Helm", "k8s", ["cncf", "chart", "deploy"], "#0F1689", badge("#0F1689", "HLM", 6)),
  ext("k8s-istio", "Istio Mesh", "k8s", ["cncf", "mesh", "mtls", "envoy"], "#466BB0", badge("#466BB0", "IST", 6.2)),
  ext("k8s-envoy", "Envoy Proxy", "k8s", ["cncf", "proxy", "edge"], "#AC6199", badge("#AC6199", "ENV", 6.2)),
  ext("k8s-argocd", "Argo CD", "k8s", ["cncf", "gitops", "cd"], "#EF7B4D", badge("#EF7B4D", "ARG", 6.2)),
  ext("k8s-otel", "OpenTelemetry", "k8s", ["cncf", "trace", "metrics"], "#4F46E5", badge("#4F46E5", "OTL", 6.2)),
  ext("k8s-etcd", "etcd", "k8s", ["cncf", "kv", "control-plane"], "#419EDA", badge("#419EDA", "ETC", 6.2)),
  // ── TECH LOGOS: DBs, Messaging, Observability, AI, Frameworks (+44 -> 56) ─
  ext("mysql", "MySQL", "tech-logos", ["sql", "db", "database"], "#00758F", dbIcon("#00758F")),
  ext("mongodb", "MongoDB", "tech-logos", ["nosql", "document", "db"], "#10AA50", dbIcon("#10AA50")),
  ext("sqlite", "SQLite", "tech-logos", ["sql", "embedded", "db"], "#003B57", dbIcon("#003B57")),
  ext("clickhouse", "ClickHouse", "tech-logos", ["olap", "analytics", "db"], "#D97706", badge("#D97706", "CH", 7.2)),
  ext("elasticsearch", "Elasticsearch", "tech-logos", ["search", "logs", "elastic"], "#00BFB3", badge("#00BFB3", "ES", 7.2)),
  ext("cassandra", "Cassandra", "tech-logos", ["nosql", "distributed", "db"], "#1287B1", dbIcon("#1287B1")),
  ext("neo4j", "Neo4j", "tech-logos", ["graph", "cypher", "db"], "#018BFF", badge("#018BFF", "N4J", 6.2)),
  ext("supabase", "Supabase", "tech-logos", ["postgres", "auth", "baas"], "#3ECF8E", badge("#3ECF8E", "SB", 7.2)),
  ext("planetscale", "PlanetScale", "tech-logos", ["mysql", "vitess", "db"], "#171717", badge("#171717", "PS", 7.2)),
  ext("pinecone", "Pinecone", "tech-logos", ["vector", "rag", "ai"], "#1C1C1C", badge("#1C1C1C", "PIN", 6.2)),
  ext("qdrant", "Qdrant", "tech-logos", ["vector", "embeddings", "ai"], "#DC244C", badge("#DC244C", "QD", 7.2)),
  ext("snowflake", "Snowflake", "tech-logos", ["warehouse", "olap", "data"], "#29B5E8", badge("#29B5E8", "SF", 7.2)),
  ext("databricks", "Databricks", "tech-logos", ["lakehouse", "spark", "ml"], "#FF3621", badge("#FF3621", "DBX", 6)),
  ext("dbt", "dbt", "tech-logos", ["analytics", "sql", "transform"], "#FF694B", badge("#FF694B", "dbt", 7.2)),
  ext("airflow", "Apache Airflow", "tech-logos", ["etl", "dag", "workflow"], "#017CEE", badge("#017CEE", "DAG", 6)),
  ext("rabbitmq", "RabbitMQ", "tech-logos", ["amqp", "queue", "broker"], "#FF6600", badge("#FF6600", "RMQ", 6)),
  ext("nats", "NATS", "tech-logos", ["messaging", "pubsub", "cncf"], "#27AAE1", badge("#27AAE1", "NAT", 6)),
  ext("temporal", "Temporal", "tech-logos", ["workflow", "durable", "saga"], "#18181B", badge("#18181B", "TMP", 6)),
  ext("prometheus", "Prometheus", "tech-logos", ["metrics", "alert", "cncf"], "#E6522C", badge("#E6522C", "PRM", 6)),
  ext("grafana", "Grafana", "tech-logos", ["dashboard", "metrics", "logs"], "#F46800", badge("#F46800", "GRF", 6)),
  ext("datadog", "Datadog", "tech-logos", ["apm", "logs", "metrics"], "#632CA6", badge("#632CA6", "DD", 7.2)),
  ext("sentry", "Sentry", "tech-logos", ["errors", "trace", "apm"], "#362D59", badge("#362D59", "SNT", 6)),
  ext("pagerduty", "PagerDuty", "tech-logos", ["oncall", "alert", "incident"], "#06AC38", badge("#06AC38", "PD", 7.2)),
  ext("terraform", "Terraform", "tech-logos", ["iac", "hcl", "infra"], "#7B42BC", badge("#7B42BC", "TF", 7.2)),
  ext("ansible", "Ansible", "tech-logos", ["iac", "config", "ops"], "#EE0000", badge("#EE0000", "ANS", 6)),
  ext("pulumi", "Pulumi", "tech-logos", ["iac", "cloud", "ts"], "#8A3391", badge("#8A3391", "PLM", 6)),
  ext("gitlab", "GitLab", "tech-logos", ["git", "ci", "devops"], "#FC6D26", badge("#FC6D26", "GL", 7.2)),
  ext("jenkins", "Jenkins", "tech-logos", ["ci", "pipeline", "build"], "#D24939", badge("#D24939", "JNK", 6)),
  ext("vault", "HashiCorp Vault", "tech-logos", ["secret", "kms", "security"], "#171717", badge("#171717", "VLT", 6)),
  ext("nginx", "NGINX", "tech-logos", ["proxy", "ingress", "http"], "#009639", badge("#009639", "NGX", 6)),
  ext("caddy", "Caddy", "tech-logos", ["proxy", "tls", "http"], "#1F88C0", badge("#1F88C0", "CDY", 6)),
  ext("cloudflare", "Cloudflare", "tech-logos", ["cdn", "waf", "workers"], "#F38020", badge("#F38020", "CF", 7.2)),
  ext("vercel", "Vercel", "tech-logos", ["hosting", "edge", "nextjs"], "#171717", box("#171717", '<polygon points="12,6.5 18,16.5 6,16.5" fill="#171717"/>')),
  ext("nextjs", "Next.js", "tech-logos", ["react", "ssr", "web"], "#171717", badge("#171717", "N", 9)),
  ext("vue", "Vue.js", "tech-logos", ["frontend", "spa", "js"], "#42B883", badge("#42B883", "VUE", 6)),
  ext("svelte", "Svelte", "tech-logos", ["frontend", "compiler", "web"], "#FF3E00", badge("#FF3E00", "SVT", 6)),
  ext("rust", "Rust", "tech-logos", ["systems", "wasm", "api"], "#CE422B", badge("#CE422B", "RS", 7.2)),
  ext("java", "Java", "tech-logos", ["spring", "jvm", "backend"], "#007396", badge("#007396", "JVM", 6)),
  ext("openai", "OpenAI", "tech-logos", ["llm", "gpt", "ai", "agent"], "#10A37F", badge("#10A37F", "GPT", 6)),
  ext("anthropic", "Anthropic Claude", "tech-logos", ["llm", "claude", "ai"], "#C6613F", badge("#C6613F", "CLD", 6)),
  ext("gemini", "Google Gemini", "tech-logos", ["llm", "ai", "multimodal"], "#1A73E8", badge("#1A73E8", "GMN", 6)),
  ext("auth0", "Auth0", "tech-logos", ["sso", "oauth", "oidc"], "#EB5424", badge("#EB5424", "A0", 7.2)),
  ext("okta", "Okta", "tech-logos", ["sso", "saml", "scim"], "#007DC1", badge("#007DC1", "OKT", 6)),
  ext("slack", "Slack", "tech-logos", ["chat", "notify", "webhook"], "#4A154B", badge("#4A154B", "SLK", 6)),
  ext("notion", "Notion", "tech-logos", ["docs", "wiki", "rfc"], "#171717", badge("#171717", "N", 8.5)),
  ext("confluence", "Confluence", "tech-logos", ["docs", "wiki", "atlassian"], "#0052CC", badge("#0052CC", "CFN", 6)),
  ext("linear", "Linear", "tech-logos", ["issues", "plan", "roadmap"], "#5E6AD2", badge("#5E6AD2", "LNR", 6)),
  ext("jira", "Jira", "tech-logos", ["issues", "atlassian", "sprint"], "#0052CC", badge("#0052CC", "JRA", 6)),
  // ── NETWORK (+8 -> 14 total) ───────────────────────────────────────────────
  ext("net-vpn", "VPN Gateway", "network", ["vpn", "ipsec", "tunnel"], "#049FD9", badge("#049FD9", "VPN", 6)),
  ext("net-nat", "NAT Gateway", "network", ["nat", "egress", "subnet"], "#049FD9", badge("#049FD9", "NAT", 6)),
  ext("net-dns", "DNS Server", "network", ["dns", "bind", "resolver"], "#0D9488", badge("#0D9488", "DNS", 6)),
  ext("net-cdn", "CDN Edge", "network", ["cdn", "pop", "edge"], "#0D9488", badge("#0D9488", "CDN", 6)),
  ext("net-proxy", "Reverse Proxy", "network", ["proxy", "tls", "http"], "#049FD9", badge("#049FD9", "PRX", 6)),
  ext("net-bastion", "Bastion Host", "network", ["ssh", "jump", "security"], "#DC2626", badge("#DC2626", "SSH", 6)),
  ext("net-peering", "VPC Peering", "network", ["mesh", "transit", "link"], "#7C3AED", badge("#7C3AED", "PER", 6)),
  ext("net-waf", "WAF Appliance", "network", ["waf", "firewall", "ddos"], "#DC2626", badge("#DC2626", "WAF", 6))
];

// packages/icons/src/manifest.ts
var SCHEMA_ICON_PACKS = [
  "general",
  "tech-logos",
  "aws",
  "azure",
  "gcp",
  "oci",
  "k8s",
  "network"
];
var icon = (id, name, category, tags, accentColor, bodySvg, opts) => ({
  id,
  name,
  category,
  tags,
  isMonochrome: opts?.isMonochrome ?? category === "general",
  hasDarkVariant: Boolean(opts?.darkAccentColor),
  viewBox: "0 0 24 24",
  bodySvg,
  accentColor,
  darkAccentColor: opts?.darkAccentColor
});
var BASE_SCHEMA_ICONS = [
  // ── 1. GENERAL (20) ────────────────────────────────────────────────────────
  icon(
    "user",
    "User",
    "general",
    ["person", "actor", "client", "c4"],
    "currentColor",
    '<circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 20a7 7 0 0 1 14 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
  ),
  icon(
    "users",
    "Users",
    "general",
    ["team", "group", "org"],
    "currentColor",
    '<circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 19a6 6 0 0 1 12 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="17" cy="9" r="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 14.5a5 5 0 0 1 5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
  ),
  icon(
    "globe",
    "Web / Globe",
    "general",
    ["internet", "browser", "public", "cdn"],
    "currentColor",
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 12h18" stroke="currentColor" stroke-width="1.5"/>'
  ),
  icon(
    "server",
    "Server",
    "general",
    ["host", "compute", "node", "service"],
    "currentColor",
    '<rect x="3" y="4" width="18" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="3" y="13.5" width="18" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="7" cy="7.25" r="1" fill="currentColor"/><circle cx="7" cy="16.75" r="1" fill="currentColor"/>'
  ),
  icon(
    "database",
    "Database",
    "general",
    ["db", "sql", "storage", "table"],
    "currentColor",
    '<ellipse cx="12" cy="6" rx="7.5" ry="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 6v12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3" fill="none" stroke="currentColor" stroke-width="1.6"/>'
  ),
  icon(
    "cloud",
    "Cloud",
    "general",
    ["saas", "region", "external"],
    "currentColor",
    '<path d="M7 18h10.5a4 4 0 0 0 .4-7.98A5.5 5.5 0 0 0 7.2 8.7 3.7 3.7 0 0 0 7 18Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
  ),
  icon(
    "lock",
    "Auth / Lock",
    "general",
    ["security", "iam", "tls", "secret"],
    "currentColor",
    '<rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  ),
  icon(
    "shield",
    "Security Shield",
    "general",
    ["waf", "compliance", "policy"],
    "currentColor",
    '<path d="M12 3l7.5 3v5.5c0 4.5-3 7.8-7.5 9.5-4.5-1.7-7.5-5-7.5-9.5V6L12 3Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 12l2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "key",
    "API Key",
    "general",
    ["token", "oauth", "jwt", "credential"],
    "currentColor",
    '<circle cx="8" cy="14" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M11 11l9-9M17 5l3 3M14 8l2 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  ),
  icon(
    "queue",
    "Queue / Stream",
    "general",
    ["message", "event", "broker", "async"],
    "currentColor",
    '<rect x="3" y="6" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="9.5" y="6" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="16" y="6" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/>'
  ),
  icon(
    "bolt",
    "Function / Compute",
    "general",
    ["lambda", "trigger", "fast", "edge"],
    "currentColor",
    '<path d="M13 2L4.5 13H11l-1 9L19.5 10H13l0-8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
  ),
  icon(
    "mobile",
    "Mobile App",
    "general",
    ["ios", "android", "phone", "client"],
    "currentColor",
    '<rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="18.2" r="0.9" fill="currentColor"/>'
  ),
  icon(
    "laptop",
    "Web Client",
    "general",
    ["desktop", "frontend", "ui"],
    "currentColor",
    '<rect x="4" y="4.5" width="16" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M2 18.5h20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
  ),
  icon(
    "terminal",
    "CLI / Worker",
    "general",
    ["shell", "script", "job", "cron"],
    "currentColor",
    '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7 9l3.5 3L7 15M12.5 15H17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "git",
    "Git Repo",
    "general",
    ["branch", "ci", "source", "code"],
    "currentColor",
    '<circle cx="6" cy="6" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="18" cy="6" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="6" cy="18" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6 8.2v7.6M18 8.2c0 4.5-6 3.5-12 7.6" fill="none" stroke="currentColor" stroke-width="1.7"/>'
  ),
  icon(
    "monitor",
    "Observability",
    "general",
    ["metrics", "logs", "apm", "trace"],
    "currentColor",
    '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6 14l3-4 3.5 3 2.5-5 3 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "webhook",
    "Webhook / API",
    "general",
    ["http", "rest", "callback"],
    "currentColor",
    '<circle cx="12" cy="6" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="6.5" cy="17.5" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="17.5" cy="17.5" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10.5 8.5L8 14.5M13.5 8.5L16 14.5M9.5 17.5h5" stroke="currentColor" stroke-width="1.6"/>'
  ),
  icon(
    "folder",
    "Storage Bucket",
    "general",
    ["files", "object", "blob", "docs"],
    "currentColor",
    '<path d="M3 7a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
  ),
  icon(
    "cpu",
    "AI / Inference",
    "general",
    ["llm", "gpu", "ml", "model"],
    "currentColor",
    '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  ),
  icon(
    "mail",
    "Email / Notify",
    "general",
    ["smtp", "alert", "notification"],
    "currentColor",
    '<rect x="3" y="5.5" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
  ),
  // ── 2. TECH LOGOS (12) ─────────────────────────────────────────────────────
  icon(
    "react",
    "React",
    "tech-logos",
    ["frontend", "ui", "spa", "js"],
    "#0891B2",
    '<ellipse cx="12" cy="12" rx="9" ry="3.8" fill="none" stroke="#0891B2" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)" fill="none" stroke="#0891B2" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-60 12 12)" fill="none" stroke="#0891B2" stroke-width="1.6"/><circle cx="12" cy="12" r="1.8" fill="#0891B2"/>',
    { darkAccentColor: "#22D3EE" }
  ),
  icon(
    "nodejs",
    "Node.js",
    "tech-logos",
    ["javascript", "runtime", "api", "backend"],
    "#15803D",
    '<path d="M12 2.5l8 4.6v9.8L12 21.5 4 16.9V7.1L12 2.5Z" fill="#15803D1A" stroke="#15803D" stroke-width="1.7" stroke-linejoin="round"/><text x="12" y="14.5" text-anchor="middle" font-size="7" font-weight="700" fill="#15803D" font-family="ui-monospace,monospace">JS</text>',
    { darkAccentColor: "#4ADE80" }
  ),
  icon(
    "python",
    "Python",
    "tech-logos",
    ["ml", "ai", "django", "fastapi"],
    "#2563EB",
    '<path d="M12 3c-3.5 0-3.5 1.8-3.5 3.5V9h7v1H6.5C4.5 10 3 11.4 3 13.8s1.3 3.7 3.5 3.7H8v-2c0-2 1.6-3.5 3.6-3.5h4.2c1.6 0 2.7-1.2 2.7-2.8V6.2C18.5 4.2 16 3 12 3Z" fill="#2563EB22" stroke="#2563EB" stroke-width="1.4"/><circle cx="10.2" cy="6.2" r="0.9" fill="#2563EB"/><circle cx="13.8" cy="17.8" r="0.9" fill="#D97706"/>',
    { darkAccentColor: "#60A5FA" }
  ),
  icon(
    "golang",
    "Go",
    "tech-logos",
    ["go", "grpc", "microservice"],
    "#0284C7",
    '<rect x="2.5" y="6.5" width="19" height="11" rx="5.5" fill="#0284C71A" stroke="#0284C7" stroke-width="1.6"/><text x="12" y="14.5" text-anchor="middle" font-size="8" font-weight="800" fill="#0284C7" font-family="ui-sans-serif,sans-serif">GO</text>',
    { darkAccentColor: "#38BDF8" }
  ),
  icon(
    "typescript",
    "TypeScript",
    "tech-logos",
    ["ts", "javascript", "web"],
    "#1D4ED8",
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="#1D4ED8" stroke="#1D4ED8" stroke-width="1.2"/><text x="15.2" y="17.8" text-anchor="end" font-size="9.5" font-weight="700" fill="#FFFFFF" font-family="ui-sans-serif,sans-serif">TS</text>'
  ),
  icon(
    "postgres",
    "PostgreSQL",
    "tech-logos",
    ["pg", "sql", "rds", "database"],
    "#336791",
    '<ellipse cx="12" cy="6" rx="7" ry="2.8" fill="#33679124" stroke="#336791" stroke-width="1.7"/><path d="M5 6v12c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8V6" fill="#33679114" stroke="#336791" stroke-width="1.7"/><path d="M5 12c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8" fill="none" stroke="#336791" stroke-width="1.5"/>',
    { darkAccentColor: "#7CB3E2" }
  ),
  icon(
    "redis",
    "Redis",
    "tech-logos",
    ["cache", "kv", "memory", "pubsub"],
    "#DC2626",
    '<path d="M12 4l8 3.6-8 3.6-8-3.6L12 4Z" fill="#DC262626" stroke="#DC2626" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 12l8 3.6 8-3.6M4 16.4l8 3.6 8-3.6" fill="none" stroke="#DC2626" stroke-width="1.6" stroke-linejoin="round"/>',
    { darkAccentColor: "#F87171" }
  ),
  icon(
    "kafka",
    "Apache Kafka",
    "tech-logos",
    ["stream", "broker", "topic", "events"],
    "#171717",
    '<circle cx="12" cy="12" r="2.6" fill="none" stroke="#242424" stroke-width="1.7"/><circle cx="12" cy="5" r="2" fill="none" stroke="#242424" stroke-width="1.6"/><circle cx="18" cy="15.5" r="2" fill="none" stroke="#242424" stroke-width="1.6"/><circle cx="6" cy="15.5" r="2" fill="none" stroke="#242424" stroke-width="1.6"/><path d="M12 7v2.4M14.3 13.3l1.9 1.1M9.7 13.3l-1.9 1.1" stroke="#242424" stroke-width="1.6"/>',
    { darkAccentColor: "#E5E7EB" }
  ),
  icon(
    "docker",
    "Docker",
    "tech-logos",
    ["container", "image", "compose"],
    "#0EA5E9",
    '<rect x="5" y="10" width="3" height="3" fill="#0EA5E9"/><rect x="8.8" y="10" width="3" height="3" fill="#0EA5E9"/><rect x="12.6" y="10" width="3" height="3" fill="#0EA5E9"/><rect x="8.8" y="6.3" width="3" height="3" fill="#0EA5E9"/><path d="M3 13.5h15.5c1.5 0 2.5-.8 3-2 .5 4.2-2.6 7-8.2 7-6 0-10-2.1-10.3-5Z" fill="#0EA5E922" stroke="#0EA5E9" stroke-width="1.5"/>'
  ),
  icon(
    "graphql",
    "GraphQL",
    "tech-logos",
    ["api", "query", "schema"],
    "#DB2777",
    '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9L12 3Z" fill="none" stroke="#DB2777" stroke-width="1.6"/><circle cx="12" cy="3" r="1.4" fill="#DB2777"/><circle cx="19.8" cy="7.5" r="1.4" fill="#DB2777"/><circle cx="19.8" cy="16.5" r="1.4" fill="#DB2777"/><circle cx="12" cy="21" r="1.4" fill="#DB2777"/><circle cx="4.2" cy="16.5" r="1.4" fill="#DB2777"/><circle cx="4.2" cy="7.5" r="1.4" fill="#DB2777"/>'
  ),
  icon(
    "stripe",
    "Stripe",
    "tech-logos",
    ["payments", "billing", "checkout"],
    "#4F46E5",
    '<rect x="3" y="4" width="18" height="16" rx="3" fill="#4F46E51A" stroke="#4F46E5" stroke-width="1.7"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="800" fill="#4F46E5">S</text>',
    { darkAccentColor: "#818CF8" }
  ),
  icon(
    "github",
    "GitHub",
    "tech-logos",
    ["git", "repo", "pr", "actions"],
    "#242424",
    '<path d="M12 2.5a9.5 9.5 0 0 0-3 18.5c.5.1.7-.2.7-.5v-1.8c-2.6.6-3.2-1.2-3.2-1.2-.4-1.1-1-1.4-1-1.4-.9-.6 0-.6 0-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1 2.8.8.1-.6.3-1 .6-1.3-2.1-.2-4.3-1-4.3-4.6 0-1 .4-1.9 1-2.5-.1-.2-.4-1.2.1-2.5 0 0 .8-.3 2.6 1a9 9 0 0 1 4.8 0c1.8-1.3 2.6-1 2.6-1 .5 1.3.2 2.3.1 2.5.6.6 1 1.5 1 2.5 0 3.6-2.2 4.4-4.3 4.6.4.3.7.9.7 1.8v2.6c0 .3.2.6.7.5A9.5 9.5 0 0 0 12 2.5Z" fill="#242424"/>',
    { darkAccentColor: "#F3F4F6" }
  ),
  // ── 3. AWS (10) ────────────────────────────────────────────────────────────
  icon(
    "aws-lambda",
    "AWS Lambda",
    "aws",
    ["serverless", "compute", "faas", "lambda"],
    "#D97706",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#ED71001A" stroke="#ED7100" stroke-width="1.6"/><path d="M7.5 17.5L11 9.5h-1.8L8.2 6.5H12l4.8 11h-2.3l-2.3-5.6-2.4 5.6H7.5Z" fill="#ED7100"/>'
  ),
  icon(
    "aws-ec2",
    "AWS EC2",
    "aws",
    ["vm", "compute", "instance"],
    "#D97706",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#ED71001A" stroke="#ED7100" stroke-width="1.6"/><rect x="7" y="7" width="10" height="10" rx="1.2" fill="none" stroke="#ED7100" stroke-width="1.6"/><path d="M9.5 4.5V7M14.5 4.5V7M9.5 17v2.5M14.5 17v2.5M4.5 9.5H7M4.5 14.5H7M17 9.5h2.5M17 14.5h2.5" stroke="#ED7100" stroke-width="1.5"/>'
  ),
  icon(
    "aws-s3",
    "Amazon S3",
    "aws",
    ["bucket", "object", "storage"],
    "#15803D",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#3F86241A" stroke="#3F8624" stroke-width="1.6"/><ellipse cx="12" cy="7.5" rx="5.5" ry="2" fill="none" stroke="#3F8624" stroke-width="1.5"/><path d="M6.5 7.5l1 9.2c0 1.1 2 1.8 4.5 1.8s4.5-.7 4.5-1.8l1-9.2" fill="none" stroke="#3F8624" stroke-width="1.5"/>'
  ),
  icon(
    "aws-rds",
    "Amazon RDS",
    "aws",
    ["database", "postgres", "mysql", "sql"],
    "#2563EB",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#3B48CC1A" stroke="#3B48CC" stroke-width="1.6"/><ellipse cx="12" cy="7.5" rx="5" ry="1.9" fill="none" stroke="#3B48CC" stroke-width="1.5"/><path d="M7 7.5v8.8c0 1 2.2 1.9 5 1.9s5-.9 5-1.9V7.5M7 11.8c0 1 2.2 1.9 5 1.9s5-.9 5-1.9" fill="none" stroke="#3B48CC" stroke-width="1.5"/>'
  ),
  icon(
    "aws-dynamodb",
    "DynamoDB",
    "aws",
    ["nosql", "kv", "database"],
    "#2563EB",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#3B48CC1A" stroke="#3B48CC" stroke-width="1.6"/><path d="M13 5.5l-4.5 7H12l-1 6 4.5-7H12l1-6Z" fill="#3B48CC"/>'
  ),
  icon(
    "aws-api-gateway",
    "API Gateway",
    "aws",
    ["rest", "http", "websocket", "edge"],
    "#7C3AED",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#8C4FFF1A" stroke="#8C4FFF" stroke-width="1.6"/><path d="M6.5 9.5L4 12l2.5 2.5M17.5 9.5L20 12l-2.5 2.5M10 16l4-8" fill="none" stroke="#8C4FFF" stroke-width="1.6" stroke-linecap="round"/>'
  ),
  icon(
    "aws-cloudfront",
    "CloudFront",
    "aws",
    ["cdn", "edge", "dns"],
    "#7C3AED",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#8C4FFF1A" stroke="#8C4FFF" stroke-width="1.6"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#8C4FFF" stroke-width="1.5"/><path d="M6.5 12h11M12 6.5a8 8 0 0 1 0 11M12 6.5a8 8 0 0 0 0 11" fill="none" stroke="#8C4FFF" stroke-width="1.2"/>'
  ),
  icon(
    "aws-sqs",
    "Amazon SQS",
    "aws",
    ["queue", "messaging", "async"],
    "#DB2777",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#E7157B1A" stroke="#E7157B" stroke-width="1.6"/><rect x="6" y="8" width="3" height="8" rx="0.6" fill="#E7157B"/><rect x="10.5" y="8" width="3" height="8" rx="0.6" fill="#E7157B"/><rect x="15" y="8" width="3" height="8" rx="0.6" fill="#E7157B"/>'
  ),
  icon(
    "aws-vpc",
    "Amazon VPC",
    "aws",
    ["network", "subnet", "cidr"],
    "#7C3AED",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#8C4FFF12" stroke="#8C4FFF" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M8.5 15h7.2a2.6 2.6 0 0 0 .3-5.2 3.5 3.5 0 0 0-6.8-.9A2.4 2.4 0 0 0 8.5 15Z" fill="none" stroke="#8C4FFF" stroke-width="1.5"/>'
  ),
  icon(
    "aws-waf",
    "AWS WAF",
    "aws",
    ["firewall", "security", "shield"],
    "#DC2626",
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#DD344C1A" stroke="#DD344C" stroke-width="1.6"/><path d="M12 6l5.5 2.2v4c0 3.2-2.2 5.4-5.5 6.8-3.3-1.4-5.5-3.6-5.5-6.8v-4L12 6Z" fill="none" stroke="#DD344C" stroke-width="1.6"/>'
  ),
  // ── 4. AZURE (6) ───────────────────────────────────────────────────────────
  icon(
    "azure-aks",
    "Azure AKS",
    "azure",
    ["kubernetes", "container", "azure"],
    "#0078D4",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#0078D41F" stroke="#0078D4" stroke-width="1.7"/><circle cx="12" cy="12" r="3" fill="none" stroke="#0078D4" stroke-width="1.6"/><path d="M12 6v3M12 15v3M6.8 9l2.6 1.5M14.6 13.5l2.6 1.5M17.2 9l-2.6 1.5M9.4 13.5L6.8 15" stroke="#0078D4" stroke-width="1.4"/>'
  ),
  icon(
    "azure-functions",
    "Azure Functions",
    "azure",
    ["serverless", "compute"],
    "#0078D4",
    '<path d="M13 3L5.5 13H12l-1 8 7.5-10H12l1-8Z" fill="#F59E0B2A" stroke="#0078D4" stroke-width="1.6" stroke-linejoin="round"/>'
  ),
  icon(
    "azure-sql",
    "Azure SQL",
    "azure",
    ["database", "sql", "managed"],
    "#0078D4",
    '<ellipse cx="12" cy="6.5" rx="7" ry="2.6" fill="#0078D422" stroke="#0078D4" stroke-width="1.6"/><path d="M5 6.5v11c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-11M5 12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6" fill="none" stroke="#0078D4" stroke-width="1.6"/>'
  ),
  icon(
    "azure-blob",
    "Blob Storage",
    "azure",
    ["storage", "object", "files"],
    "#0078D4",
    '<rect x="3.5" y="5" width="17" height="14" rx="2" fill="#0078D418" stroke="#0078D4" stroke-width="1.6"/><rect x="6.5" y="9" width="11" height="2.8" rx="0.8" fill="#0078D4"/><rect x="6.5" y="13.5" width="11" height="2.8" rx="0.8" fill="#0078D488"/>'
  ),
  icon(
    "azure-vnet",
    "Azure VNet",
    "azure",
    ["network", "subnet", "vpc"],
    "#0078D4",
    '<path d="M8 7l-4 5 4 5M16 7l4 5-4 5" fill="none" stroke="#0078D4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.2" fill="#0078D4"/>'
  ),
  icon(
    "azure-entra",
    "Entra ID",
    "azure",
    ["auth", "sso", "iam", "identity"],
    "#0284C7",
    '<path d="M12 3.5l8 9-8 8-8-8 8-9Z" fill="#0284C71F" stroke="#0284C7" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.4" fill="#0284C7"/>'
  ),
  // ── 5. GCP (6) ─────────────────────────────────────────────────────────────
  icon(
    "gcp-cloud-run",
    "Cloud Run",
    "gcp",
    ["container", "serverless", "gcp"],
    "#1A73E8",
    '<path d="M5 4l14 8-14 8 3-8-3-8Z" fill="#1A73E822" stroke="#1A73E8" stroke-width="1.6" stroke-linejoin="round"/>'
  ),
  icon(
    "gcp-gke",
    "Google GKE",
    "gcp",
    ["kubernetes", "cluster", "gcp"],
    "#1A73E8",
    '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9L12 3Z" fill="#1A73E81A" stroke="#1A73E8" stroke-width="1.6"/><circle cx="12" cy="12" r="2.8" fill="#1A73E8"/>'
  ),
  icon(
    "gcp-bigquery",
    "BigQuery",
    "gcp",
    ["warehouse", "analytics", "sql"],
    "#1A73E8",
    '<circle cx="10.5" cy="10.5" r="6" fill="#1A73E81A" stroke="#1A73E8" stroke-width="1.7"/><path d="M15 15l5 5M8 12V9.5M10.5 12V8M13 12v-1.8" stroke="#1A73E8" stroke-width="1.8" stroke-linecap="round"/>'
  ),
  icon(
    "gcp-pubsub",
    "Pub/Sub",
    "gcp",
    ["messaging", "stream", "events"],
    "#1A73E8",
    '<circle cx="12" cy="12" r="2.8" fill="#1A73E8"/><circle cx="5.5" cy="7" r="1.8" fill="#1A73E899"/><circle cx="18.5" cy="7" r="1.8" fill="#1A73E899"/><circle cx="5.5" cy="17" r="1.8" fill="#1A73E899"/><circle cx="18.5" cy="17" r="1.8" fill="#1A73E899"/><path d="M7.1 8.1L9.7 10.2M16.9 8.1l-2.6 2.1M7.1 15.9l2.6-2.1M16.9 15.9l-2.6-2.1" stroke="#1A73E8" stroke-width="1.4"/>'
  ),
  icon(
    "gcp-spanner",
    "Cloud Spanner",
    "gcp",
    ["database", "distributed", "sql"],
    "#1A73E8",
    '<rect x="4" y="4" width="16" height="16" rx="3" fill="#1A73E818" stroke="#1A73E8" stroke-width="1.6"/><circle cx="12" cy="12" r="4" fill="none" stroke="#1A73E8" stroke-width="1.6"/><path d="M12 5v3M12 16v3M5 12h3M16 12h3" stroke="#1A73E8" stroke-width="1.6"/>'
  ),
  icon(
    "gcp-gcs",
    "Cloud Storage",
    "gcp",
    ["bucket", "object", "files"],
    "#1A73E8",
    '<rect x="4" y="5" width="16" height="6" rx="1.2" fill="#1A73E820" stroke="#1A73E8" stroke-width="1.6"/><rect x="4" y="13" width="16" height="6" rx="1.2" fill="#1A73E814" stroke="#1A73E8" stroke-width="1.6"/><circle cx="8" cy="8" r="1" fill="#1A73E8"/><circle cx="8" cy="16" r="1" fill="#1A73E8"/>'
  ),
  // ── 6. OCI (4) ─────────────────────────────────────────────────────────────
  icon(
    "oci-compute",
    "OCI Compute",
    "oci",
    ["oracle", "vm", "cloud"],
    "#C74634",
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="#C746341A" stroke="#C74634" stroke-width="1.6"/><rect x="7" y="7" width="10" height="10" rx="1.5" fill="none" stroke="#C74634" stroke-width="1.6"/>'
  ),
  icon(
    "oci-adb",
    "Autonomous DB",
    "oci",
    ["oracle", "database", "sql"],
    "#C74634",
    '<ellipse cx="12" cy="6.5" rx="6.5" ry="2.5" fill="#C7463420" stroke="#C74634" stroke-width="1.6"/><path d="M5.5 6.5v11c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-11" fill="none" stroke="#C74634" stroke-width="1.6"/>'
  ),
  icon(
    "oci-vcn",
    "OCI VCN",
    "oci",
    ["oracle", "network", "subnet"],
    "#C74634",
    '<rect x="3" y="4" width="18" height="16" rx="3" fill="#C7463412" stroke="#C74634" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="3" fill="none" stroke="#C74634" stroke-width="1.6"/>'
  ),
  icon(
    "oci-object",
    "OCI Object Store",
    "oci",
    ["oracle", "bucket", "storage"],
    "#C74634",
    '<path d="M5 7h14l-1.5 11.5a2 2 0 0 1-2 1.5H8.5a2 2 0 0 1-2-1.5L5 7Z" fill="#C7463418" stroke="#C74634" stroke-width="1.6"/><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7" fill="none" stroke="#C74634" stroke-width="1.6"/>'
  ),
  // ── 7. KUBERNETES (6) ──────────────────────────────────────────────────────
  icon(
    "k8s-pod",
    "K8s Pod",
    "k8s",
    ["kubernetes", "container", "workload"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE51F" stroke="#326CE5" stroke-width="1.7"/><rect x="8.5" y="8.5" width="7" height="7" rx="1" fill="#326CE533" stroke="#326CE5" stroke-width="1.4"/>'
  ),
  icon(
    "k8s-deployment",
    "Deployment",
    "k8s",
    ["kubernetes", "replicaset", "rollout"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE514" stroke="#326CE5" stroke-width="1.6"/><rect x="7.5" y="8" width="4" height="4" fill="#326CE5"/><rect x="12.5" y="8" width="4" height="4" fill="#326CE599"/><rect x="10" y="12.8" width="4" height="4" fill="#326CE5CC"/>'
  ),
  icon(
    "k8s-service",
    "K8s Service",
    "k8s",
    ["kubernetes", "svc", "clusterip"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE518" stroke="#326CE5" stroke-width="1.6"/><circle cx="12" cy="8.5" r="1.5" fill="#326CE5"/><circle cx="8.5" cy="14.5" r="1.5" fill="#326CE5"/><circle cx="15.5" cy="14.5" r="1.5" fill="#326CE5"/><path d="M12 10l-2.8 3.2M12 10l2.8 3.2" stroke="#326CE5" stroke-width="1.4"/>'
  ),
  icon(
    "k8s-ingress",
    "Ingress",
    "k8s",
    ["kubernetes", "nginx", "proxy", "tls"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE518" stroke="#326CE5" stroke-width="1.6"/><path d="M7 12h10M13.5 8.5L17 12l-3.5 3.5" fill="none" stroke="#326CE5" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "k8s-configmap",
    "ConfigMap",
    "k8s",
    ["kubernetes", "env", "config"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE514" stroke="#326CE5" stroke-width="1.6"/><path d="M8.5 9.5h7M8.5 12h7M8.5 14.5h4.5" stroke="#326CE5" stroke-width="1.6" stroke-linecap="round"/>'
  ),
  icon(
    "k8s-pvc",
    "Volume / PVC",
    "k8s",
    ["kubernetes", "storage", "disk"],
    "#326CE5",
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE514" stroke="#326CE5" stroke-width="1.6"/><ellipse cx="12" cy="9.5" rx="4.2" ry="1.6" fill="none" stroke="#326CE5" stroke-width="1.4"/><path d="M7.8 9.5v5c0 .9 1.9 1.6 4.2 1.6s4.2-.7 4.2-1.6v-5" fill="none" stroke="#326CE5" stroke-width="1.4"/>'
  ),
  // ── 8. NETWORK / CISCO (6) ─────────────────────────────────────────────────
  icon(
    "net-router",
    "Router",
    "network",
    ["cisco", "gateway", "bgp", "l3"],
    "#049FD9",
    '<circle cx="12" cy="12" r="8.5" fill="#049FD91A" stroke="#049FD9" stroke-width="1.7"/><path d="M12 6.5v11M6.5 12h11M12 6.5l-2 2M12 6.5l2 2M12 17.5l-2-2M12 17.5l2-2M6.5 12l2-2M6.5 12l2 2M17.5 12l-2-2M17.5 12l-2 2" stroke="#049FD9" stroke-width="1.35" stroke-linecap="round"/>'
  ),
  icon(
    "net-switch",
    "Switch",
    "network",
    ["cisco", "vlan", "l2", "ethernet"],
    "#049FD9",
    '<rect x="3" y="7" width="18" height="10" rx="2" fill="#049FD91A" stroke="#049FD9" stroke-width="1.7"/><path d="M7 10.5h6M11.5 9l1.8 1.5-1.8 1.5M17 13.5h-6M12.5 12l-1.8 1.5 1.8 1.5" stroke="#049FD9" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>'
  ),
  icon(
    "net-firewall",
    "Firewall",
    "network",
    ["cisco", "asa", "security", "dmz"],
    "#DC2626",
    '<rect x="3" y="5" width="18" height="14" rx="1.5" fill="#DC262618" stroke="#DC2626" stroke-width="1.6"/><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19" stroke="#DC2626" stroke-width="1.3"/>'
  ),
  icon(
    "net-lb",
    "Load Balancer",
    "network",
    ["lb", "alb", "envoy", "proxy"],
    "#0D9488",
    '<circle cx="6" cy="12" r="2.2" fill="#0D9488"/><circle cx="18" cy="6.5" r="2" fill="#0D9488"/><circle cx="18" cy="12" r="2" fill="#0D9488"/><circle cx="18" cy="17.5" r="2" fill="#0D9488"/><path d="M8.2 12h7.8M8 11l8-4M8 13l8 4" stroke="#0D9488" stroke-width="1.6" stroke-linecap="round"/>'
  ),
  icon(
    "net-nas",
    "NAS / SAN",
    "network",
    ["storage", "raid", "nfs", "smb"],
    "#475569",
    '<rect x="5" y="4" width="14" height="16" rx="2" fill="#47556918" stroke="#475569" stroke-width="1.7"/><path d="M5 9.5h14M5 14.5h14M8.5 6.8h.01M8.5 12h.01M8.5 17.2h.01" stroke="#475569" stroke-width="1.7" stroke-linecap="round"/>',
    { darkAccentColor: "#94A3B8" }
  ),
  icon(
    "net-wlc",
    "Wireless WLC",
    "network",
    ["wifi", "ap", "cisco", "wlan"],
    "#049FD9",
    '<circle cx="12" cy="15.5" r="1.8" fill="#049FD9"/><path d="M8.2 12.2a5.5 5.5 0 0 1 7.6 0M5.3 9.3a9.5 9.5 0 0 1 13.4 0" fill="none" stroke="#049FD9" stroke-width="1.7" stroke-linecap="round"/>'
  )
];
var BUILTIN_SCHEMA_ICONS = [
  ...BASE_SCHEMA_ICONS,
  ...EXTENDED_SCHEMA_ICONS
];
var BUILTIN_SCHEMA_ICON_MAP = new Map(
  BUILTIN_SCHEMA_ICONS.map((entry) => [entry.id, entry])
);

// src/utils/iconCatalogEngine.ts
var ICON_PACKS = SCHEMA_ICON_PACKS;
var BUILTIN_ICON_CATALOG = BUILTIN_SCHEMA_ICONS.map((icon2) => ({
  id: icon2.id,
  name: icon2.name,
  pack: icon2.category,
  category: icon2.category,
  keywords: icon2.tags,
  color: icon2.accentColor === "currentColor" ? "#475569" : icon2.accentColor,
  svgBody: icon2.bodySvg
}));
function sanitizeCustomSvg(raw) {
  if (typeof raw !== "string" || !raw.trim()) {
    return { ok: false, error: "SVG content is required." };
  }
  if (raw.length > 64e3) {
    return { ok: false, error: "SVG file exceeds 64 KB limit." };
  }
  let svg = raw.trim();
  if (!/<svg[\s>]/i.test(svg) || !/<\/svg>/i.test(svg)) {
    return { ok: false, error: "Uploaded file must contain a valid <svg>...</svg> element." };
  }
  svg = svg.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, "").replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "").replace(/<object\b[\s\S]*?<\/object>/gi, "").replace(/<embed\b[^>]*\/?>/gi, "").replace(
    /<style\b[\s\S]*?<\/style>/gi,
    (block) => /@import|expression\s*\(|javascript:|url\s*\(\s*['"]?https?:/i.test(block) ? "" : block
  ).replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(
    /\s+(?:xlink:)?(?:href|src)\s*=\s*(?:"\s*(?:javascript:|data:text\/html)[^"]*"|'\s*(?:javascript:|data:text\/html)[^']*')/gi,
    ""
  );
  if (!/<svg[\s>]/i.test(svg)) {
    return { ok: false, error: "SVG did not pass security sanitization." };
  }
  return { ok: true, svg };
}
function searchIcons(query = "", pack, customIcons = []) {
  const q = query.trim().toLowerCase();
  const builtin = BUILTIN_ICON_CATALOG.filter((item) => {
    if (pack && item.pack !== pack) return false;
    if (!q) return true;
    return item.id.toLowerCase().includes(q) || item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q) || item.keywords.some((k) => k.toLowerCase().includes(q));
  });
  const custom = customIcons.filter((item) => {
    if (!q) return true;
    return item.name.toLowerCase().includes(q);
  });
  return { builtin, custom };
}

// server/routes/phase2DiagramRoutes.ts
var VALID_CANONICAL_TYPES = /* @__PURE__ */ new Set([
  "freeform-diagram",
  "cloud-architecture-diagram",
  "flowchart-diagram",
  "entity-relationship-diagram",
  "sequence-diagram",
  "bpmn-diagram"
]);
function safeAsync(fn) {
  return (req, res, next) => {
    void Promise.resolve(fn(req, res, next)).catch(next);
  };
}
function registerPhase2DiagramRoutes(app, deps) {
  const { dataDir: dataDir2, requireAuth } = deps;
  const customIconsFile = path6.join(dataDir2, "custom-icons.json");
  async function readCustomIcons() {
    try {
      const raw = await fs4.readFile(customIconsFile, "utf-8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  async function writeCustomIcons(items) {
    await safeAtomicWriteFile(customIconsFile, JSON.stringify(items, null, 2), 384);
  }
  app.post("/api/diagrams/parse", requireAuth("read"), safeAsync(async (req, res) => {
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'Diagram source "code" is required.' });
      return;
    }
    const explicitType = typeof req.body?.diagramType === "string" && VALID_CANONICAL_TYPES.has(req.body.diagramType) ? req.body.diagramType : void 0;
    const result = parseAnyDiagram(code, explicitType);
    res.json({
      ok: result.ok,
      diagramType: result.diagramType,
      title: result.title || null,
      diagnostics: result.diagnostics,
      stats: {
        nodes: result.nodeCount,
        edges: result.edgeCount,
        groups: result.groupCount
      }
    });
  }));
  app.post("/api/diagrams/format", requireAuth("read"), safeAsync(async (req, res) => {
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'Diagram source "code" is required.' });
      return;
    }
    const explicitType = typeof req.body?.diagramType === "string" && VALID_CANONICAL_TYPES.has(req.body.diagramType) ? req.body.diagramType : void 0;
    res.json({ ok: true, formatted: formatAnyDiagram(code, explicitType) });
  }));
  app.post("/api/diagrams/convert-freeform", requireAuth("read"), safeAsync(async (req, res) => {
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'DSL "code" is required.' });
      return;
    }
    const freeform = convertDslToFreeformDiagram(code);
    const validated = validateFreeformDiagramJson(freeform);
    res.json({
      ok: validated.ok,
      freeform: validated.diagram,
      issues: validated.issues
    });
  }));
  app.post("/api/diagrams/export-bpmn", requireAuth("read"), safeAsync(async (req, res) => {
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'BPMN DSL "code" is required.' });
      return;
    }
    const parsed = parseBpmnDsl(code);
    const xml = compileBpmnToXml(parsed);
    if (req.body?.returnAs === "file") {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="diagram.bpmn"');
      res.send(xml);
      return;
    }
    res.json({ ok: true, xml, diagnostics: parsed.diagnostics });
  }));
  app.post("/api/render/elements", requireAuth("read-write"), safeAsync(async (req, res) => {
    const diagramType = String(req.body?.diagramType || "").trim();
    if (!VALID_CANONICAL_TYPES.has(diagramType)) {
      res.status(400).json({
        ok: false,
        error: `Valid diagramType is required (${Array.from(VALID_CANONICAL_TYPES).join(", ")}).`
      });
      return;
    }
    const theme = req.body?.theme === "dark" ? "dark" : "light";
    const background = req.body?.background !== false;
    if (diagramType === "freeform-diagram") {
      const payload = req.body?.freeformElements ? { title: typeof req.body?.title === "string" ? req.body.title : void 0, elements: req.body.freeformElements } : req.body?.freeformJson;
      const checked = validateFreeformDiagramJson(payload);
      if (!checked.ok || !checked.diagram) {
        res.status(400).json({ ok: false, error: "Invalid freeform diagram payload.", issues: checked.issues });
        return;
      }
      const svg2 = renderDiagramToSvg("freeform-diagram", {
        freeformDiagram: checked.diagram,
        theme,
        background
      });
      if (req.body?.returnImageAsFile) {
        res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
        res.send(svg2);
        return;
      }
      res.json({
        ok: true,
        diagramType,
        svg: svg2,
        elementCount: checked.diagram.elements.length,
        warnings: checked.issues.filter((i) => i.severity === "warning")
      });
      return;
    }
    const code = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: `"code" is required for ${diagramType}.` });
      return;
    }
    const parsed = parseAnyDiagram(code, diagramType);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, error: "Diagram DSL contains syntax errors.", diagnostics: parsed.diagnostics });
      return;
    }
    const svg = renderDiagramToSvg(diagramType, { code, theme, background });
    if (req.body?.returnImageAsFile) {
      res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
      res.send(svg);
      return;
    }
    res.json({
      ok: true,
      diagramType,
      svg,
      stats: { nodes: parsed.nodeCount, edges: parsed.edgeCount, groups: parsed.groupCount },
      diagnostics: parsed.diagnostics
    });
  }));
  app.get("/api/icons", requireAuth("read"), safeAsync(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const packParam = typeof req.query.pack === "string" ? req.query.pack.trim().toLowerCase() : "";
    const pack = ICON_PACKS.includes(packParam) ? packParam : void 0;
    const customIcons = await readCustomIcons();
    const results = searchIcons(q, pack, customIcons);
    res.json({
      ok: true,
      packs: ICON_PACKS,
      builtin: results.builtin,
      custom: results.custom
    });
  }));
  app.post("/api/icons", requireAuth("read-write"), safeAsync(async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, "-").slice(0, 48) : "";
    const rawSvg = typeof req.body?.svg === "string" ? req.body.svg : "";
    if (!name) {
      res.status(400).json({ ok: false, error: "Icon name is required." });
      return;
    }
    const sanitized = sanitizeCustomSvg(rawSvg);
    if (!sanitized.ok) {
      res.status(400).json({ ok: false, error: sanitized.error });
      return;
    }
    const existing = await readCustomIcons();
    const icon2 = {
      id: `icon_${crypto5.randomBytes(5).toString("hex")}`,
      name,
      svgSanitized: sanitized.svg,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const next = [icon2, ...existing.filter((c) => c.name !== name)].slice(0, 200);
    await writeCustomIcons(next);
    res.status(201).json({ ok: true, icon: icon2 });
  }));
  app.delete("/api/icons/:iconId", requireAuth("read-write"), safeAsync(async (req, res) => {
    const iconId = String(req.params.iconId || "");
    const existing = await readCustomIcons();
    const next = existing.filter((c) => c.id !== iconId);
    if (next.length === existing.length) {
      res.status(404).json({ ok: false, error: "Custom icon not found." });
      return;
    }
    await writeCustomIcons(next);
    res.json({ ok: true, deletedIconId: iconId });
  }));
  app.post("/api/diagramming/render", requireAuth("read"), safeAsync(async (req, res) => {
    const rawCode = typeof req.body?.code === "string" ? req.body.code.slice(0, 12e4) : "";
    const rawType = typeof req.body?.diagramType === "string" ? req.body.diagramType.trim() : "";
    const diagramType = VALID_CANONICAL_TYPES.has(rawType) ? rawType : "cloud-architecture-diagram";
    const theme = req.body?.theme === "dark" ? "dark" : "light";
    const background = req.body?.background !== false;
    const format = req.body?.format === "svg" ? "svg" : req.body?.format === "png" ? "png" : "json";
    const scale = Math.min(3, Math.max(1, Number(req.body?.scale) || 2));
    if (!rawCode.trim()) {
      res.status(400).json({ ok: false, error: 'Diagram source "code" is required.' });
      return;
    }
    const parsed = parseAnyDiagram(rawCode, diagramType);
    if (!parsed.ok) {
      res.status(400).json({
        ok: false,
        diagramType: parsed.diagramType,
        error: "Diagram DSL contains syntax errors.",
        diagnostics: parsed.diagnostics
      });
      return;
    }
    const svg = renderDiagramToSvg(parsed.diagramType, {
      code: rawCode,
      theme,
      background
    });
    if (format === "svg") {
      res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
      res.send(svg);
      return;
    }
    if (format === "png") {
      try {
        const resvgMod = await import("@resvg/resvg-js");
        const resvg = new resvgMod.Resvg(svg, { fitTo: { mode: "zoom", value: scale } });
        const png = resvg.render().asPng();
        res.setHeader("Content-Type", "image/png");
        res.send(Buffer.from(png));
        return;
      } catch (err) {
        res.status(501).json({
          ok: false,
          error: "Server PNG rasterizer (@resvg/resvg-js) is unavailable in this runtime.",
          detail: err instanceof Error ? err.message : void 0
        });
        return;
      }
    }
    res.json({
      ok: true,
      diagramType: parsed.diagramType,
      title: parsed.title || null,
      stats: {
        nodes: parsed.nodeCount,
        edges: parsed.edgeCount,
        groups: parsed.groupCount
      },
      diagnostics: parsed.diagnostics,
      svg
    });
  }));
  app.get("/api/diagramming/openapi.json", (_req, res) => {
    res.json({
      openapi: "3.1.0",
      info: {
        title: "Calque Schema Diagramming & Governance API",
        version: "1.0.0",
        description: "Deterministic DSL rendering, governance models, Eraserbot PR monitors, OAuth integrations (GitHub, Notion, Confluence), and MCP JSON-RPC endpoints."
      },
      servers: [{ url: "/", description: "Current Calque instance" }],
      paths: {
        "/api/diagramming/render": {
          post: {
            summary: "Render architecture, flowchart, ERD, sequence, or BPMN DSL to SVG",
            security: [{ bearerAuth: [] }],
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["code"],
                    properties: {
                      code: { type: "string" },
                      diagramType: {
                        type: "string",
                        enum: Array.from(VALID_CANONICAL_TYPES)
                      },
                      theme: { type: "string", enum: ["light", "dark"], default: "light" },
                      background: { type: "boolean", default: true },
                      format: { type: "string", enum: ["json", "svg", "png"], default: "json" },
                      scale: { type: "number", minimum: 1, maximum: 3, default: 2 }
                    }
                  }
                }
              }
            },
            responses: {
              "200": { description: "Rendered SVG and parsed graph statistics." },
              "400": { description: "Syntax diagnostics or missing input." },
              "401": { description: "Bearer token required." }
            }
          }
        },
        "/api/diagrams/parse": {
          post: { summary: "Validate & parse any supported Calque diagram grammar" }
        },
        "/api/diagrams/format": {
          post: { summary: "Deterministically format DSL or Freeform diagram JSON" }
        },
        "/api/diagrams/export-bpmn": {
          post: { summary: "Compile BPMN DSL to BPMN 2.0 XML + DI" }
        },
        "/api/schema/monitors": {
          get: { summary: "List active Eraserbot PR monitors" },
          post: { summary: "Create a PR architecture monitor" }
        },
        "/api/schema/monitors/test": {
          post: { summary: "Dry-run changed file paths against active PR monitors" }
        },
        "/api/webhooks/github/eraserbot": {
          post: { summary: "HMAC-SHA256 verified GitHub PR webhook endpoint" }
        },
        "/api/integrations/catalog": {
          get: { summary: "Inspect real OAuth configuration and connection status" }
        },
        "/api/integrations/github/sync": {
          post: { summary: "Push Markdown or SVG diagram artifact to GitHub repository" }
        },
        "/api/integrations/notion/sync": {
          post: { summary: "Create or update a Notion documentation page with diagram summary" }
        },
        "/api/integrations/confluence/sync": {
          post: { summary: "Publish a Confluence v2 documentation page via Atlassian OAuth" }
        },
        "/api/mcp": {
          get: { summary: "MCP server manifest & capabilities" },
          post: { summary: "MCP JSON-RPC 2.0 endpoint (initialize, tools/list, tools/call)" }
        }
      },
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT / Schema API Token" }
        }
      }
    });
  });
}

// apps/schema/server.ts
function resolveBaseAppUrl() {
  const raw = process.env.APP_URL;
  return (raw && raw !== "MY_APP_URL" ? raw : "http://localhost:3101").replace(/\/+$/, "");
}
var dataDir = process.env.SCHEMA_DATA_DIR || path7.resolve(import.meta.dirname, ".data");
var storage = getStorageAdapter({ dataDir });
var service = createCalqueAppServer({
  appId: "schema",
  defaultItemType: "diagram",
  dataDir,
  staticDistDir: path7.resolve(import.meta.dirname, "..", "..", "dist"),
  verifyExternalToken: async (rawToken) => {
    const res = await verifySchemaApiToken(dataDir, rawToken);
    if (!res.ok) return { ok: false };
    return { ok: true, scope: res.token.scope, actor: res.token.label };
  },
  registerCustomRoutes: (app, ctx) => {
    app.get("/api/ready", (_req, res) => {
      try {
        storage.set("_health", "ready_probe", { ts: Date.now() });
        res.json({ ok: true, ready: true, service: "schema", storageEngine: storage.engine });
      } catch (err) {
        res.status(503).json({
          ok: false,
          ready: false,
          error: err instanceof Error ? err.message : "Storage unavailable"
        });
      }
    });
    app.get("/api/presets", ctx.requireAuth("read"), (_req, res) => {
      const rows = storage.list("schema_presets");
      res.json({ ok: true, presets: rows.map((r) => r.value) });
    });
    app.post("/api/presets", ctx.requireAuth("read-write"), (req, res) => {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
      if (!name) {
        res.status(400).json({ ok: false, error: "Preset name is required." });
        return;
      }
      const id = typeof body.id === "string" && body.id.trim() ? body.id.trim().slice(0, 80) : `preset_${crypto6.randomBytes(6).toString("hex")}`;
      const record = { ...body, id, name, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      storage.set("schema_presets", id, record);
      res.status(201).json({ ok: true, preset: record });
    });
    app.delete("/api/presets/:id", ctx.requireAuth("read-write"), (req, res) => {
      const id = String(req.params.id || "").slice(0, 80);
      if (!storage.delete("schema_presets", id)) {
        res.status(404).json({ ok: false, error: "Preset not found." });
        return;
      }
      res.json({ ok: true });
    });
    app.get("/api/embedTokens", ctx.requireAuth("read"), (_req, res) => {
      const rows = storage.list("schema_embed_tokens");
      res.json({ ok: true, tokens: rows.map((r) => r.value) });
    });
    app.post("/api/embedTokens", ctx.requireAuth("read-write"), (req, res) => {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const sceneId = typeof body.sceneId === "string" ? body.sceneId.trim().slice(0, 120) : "";
      if (!sceneId) {
        res.status(400).json({ ok: false, error: "sceneId is required." });
        return;
      }
      const id = `emb_${crypto6.randomBytes(8).toString("hex")}`;
      const record = {
        id,
        sceneId,
        mode: body.mode === "interactive" ? "interactive" : "view",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      storage.set("schema_embed_tokens", id, record);
      res.status(201).json({ ok: true, token: record });
    });
    app.delete("/api/embedTokens/:id", ctx.requireAuth("read-write"), (req, res) => {
      const id = String(req.params.id || "").slice(0, 80);
      if (!storage.delete("schema_embed_tokens", id)) {
        res.status(404).json({ ok: false, error: "Embed token not found." });
        return;
      }
      res.json({ ok: true });
    });
    app.post("/api/ai/workspace", ctx.requireAuth("read-write"), (_req, res) => {
      if (!process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY) {
        res.status(503).json({
          ok: false,
          code: "AI_NOT_CONFIGURED",
          error: "No AI provider key configured on this standalone Schema container. Set GEMINI_API_KEY to enable live AI generation."
        });
        return;
      }
      res.status(501).json({
        ok: false,
        code: "USE_UNIFIED_AI_GATEWAY",
        error: "Provider key detected. Configure CALQUE_AI_GATEWAY_URL or run via the unified server for streaming AI generation."
      });
    });
    registerPhase2DiagramRoutes(app, {
      dataDir: ctx.dataDir,
      requireAuth: ctx.requireAuth
    });
    registerSchemaPlatformRoutes(app, {
      dataDir: ctx.dataDir,
      requireAuth: ctx.requireAuth
    });
    app.get("/api/integrations/catalog", (_req, res) => {
      const base = resolveBaseAppUrl();
      res.json({
        ok: true,
        integrations: [
          {
            id: "github",
            name: "GitHub",
            category: "Source Control & Eraserbot",
            description: "OAuth repository sync, PR architecture monitors, and HMAC webhook updates.",
            configured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
            connected: false,
            accountLabel: null,
            requiredEnv: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "GITHUB_WEBHOOK_SECRET", "GITHUB_APP_TOKEN"],
            callbackUri: `${base}/auth/callback/github`,
            syncEndpoint: "/api/integrations/github/sync"
          },
          {
            id: "notion",
            name: "Notion",
            category: "Documentation",
            description: "Push technical RFC docs and live diagram links directly into Notion pages.",
            configured: Boolean(process.env.NOTION_CLIENT_ID && process.env.NOTION_CLIENT_SECRET),
            connected: false,
            accountLabel: null,
            requiredEnv: ["NOTION_CLIENT_ID", "NOTION_CLIENT_SECRET"],
            callbackUri: `${base}/auth/callback/notion`,
            syncEndpoint: "/api/integrations/notion/sync"
          },
          {
            id: "confluence",
            name: "Confluence",
            category: "Documentation",
            description: "Publish architecture specs and diagram snapshots to Atlassian Confluence Cloud.",
            configured: Boolean(process.env.CONFLUENCE_CLIENT_ID && process.env.CONFLUENCE_CLIENT_SECRET),
            connected: false,
            accountLabel: null,
            requiredEnv: ["CONFLUENCE_CLIENT_ID", "CONFLUENCE_CLIENT_SECRET"],
            callbackUri: `${base}/auth/callback/confluence`,
            syncEndpoint: "/api/integrations/confluence/sync"
          },
          {
            id: "vscode",
            name: "VS Code Extension",
            category: "Editor & Local Dev",
            description: "Local extension in extensions/calque-vscode for .mmd/.calque preview, push/pull, and MCP.",
            configured: true,
            connected: false,
            scaffoldPath: "extensions/calque-vscode",
            requiredEnv: [],
            callbackUri: null,
            syncEndpoint: "/api/diagramming/render"
          }
        ]
      });
    });
  }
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
