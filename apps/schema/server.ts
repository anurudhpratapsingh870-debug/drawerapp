import crypto from 'node:crypto';
import path from 'path';
import { createCalqueAppServer } from '../../packages/service-kit/src/index.ts';
import {
  closeAllStorageAdapters,
  getStorageAdapter,
} from '../../packages/storage/src/index.ts';
import {
  registerSchemaPlatformRoutes,
  verifySchemaApiToken,
} from '../../server/routes/schemaPlatformRoutes.ts';
import { registerPhase2DiagramRoutes } from '../../server/routes/phase2DiagramRoutes.ts';

function resolveBaseAppUrl(): string {
  const raw = process.env.APP_URL;
  return (raw && raw !== 'MY_APP_URL' ? raw : 'http://localhost:3101').replace(/\/+$/, '');
}

/**
 * Standalone Calque Schema Service (`apps/schema`, default port 3101).
 *
 * Full parity with unified `server.js`:
 * - Accepts both SSO HMAC tokens AND `cs_*` SHA-256 Schema API Tokens
 * - Mounts all 17 Schema MCP tools, Eraserbot PR monitors + diff pipeline + runs log,
 *   HMAC raw-byte webhook, Diagramming API (`svg` / `png` / `json` + OpenAPI 3.1),
 *   version snapshots/diff, persistent chats, presets CRUD, embed tokens CRUD,
 *   honest AI `503` guard, `/api/ready`, and graceful `SIGTERM` SQLite flush.
 */
const dataDir = process.env.SCHEMA_DATA_DIR || path.resolve(import.meta.dirname, '.data');
const storage = getStorageAdapter({ dataDir });

const service = createCalqueAppServer({
  appId: 'schema',
  defaultItemType: 'diagram',
  dataDir,
  staticDistDir: path.resolve(import.meta.dirname, '..', '..', 'dist'),
  verifyExternalToken: async (rawToken) => {
    const res = await verifySchemaApiToken(dataDir, rawToken);
    if (!res.ok) return { ok: false };
    return { ok: true, scope: res.token.scope, actor: res.token.label };
  },
  registerCustomRoutes: (app, ctx) => {
    // Readiness probe verifying SQLite/Postgres storage health
    app.get('/api/ready', (_req, res) => {
      try {
        storage.set('_health', 'ready_probe', { ts: Date.now() });
        res.json({ ok: true, ready: true, service: 'schema', storageEngine: storage.engine });
      } catch (err) {
        res.status(503).json({
          ok: false,
          ready: false,
          error: err instanceof Error ? err.message : 'Storage unavailable',
        });
      }
    });

    // Presets CRUD (SQLite-backed)
    app.get('/api/presets', ctx.requireAuth('read'), (_req, res) => {
      const rows = storage.list<Record<string, unknown>>('schema_presets');
      res.json({ ok: true, presets: rows.map((r) => r.value) });
    });

    app.post('/api/presets', ctx.requireAuth('read-write'), (req, res) => {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
      if (!name) {
        res.status(400).json({ ok: false, error: 'Preset name is required.' });
        return;
      }
      const id =
        typeof body.id === 'string' && body.id.trim()
          ? body.id.trim().slice(0, 80)
          : `preset_${crypto.randomBytes(6).toString('hex')}`;
      const record = { ...body, id, name, updatedAt: new Date().toISOString() };
      storage.set('schema_presets', id, record);
      res.status(201).json({ ok: true, preset: record });
    });

    app.delete('/api/presets/:id', ctx.requireAuth('read-write'), (req, res) => {
      const id = String(req.params.id || '').slice(0, 80);
      if (!storage.delete('schema_presets', id)) {
        res.status(404).json({ ok: false, error: 'Preset not found.' });
        return;
      }
      res.json({ ok: true });
    });

    // Embed tokens CRUD (SQLite-backed)
    app.get('/api/embedTokens', ctx.requireAuth('read'), (_req, res) => {
      const rows = storage.list<Record<string, unknown>>('schema_embed_tokens');
      res.json({ ok: true, tokens: rows.map((r) => r.value) });
    });

    app.post('/api/embedTokens', ctx.requireAuth('read-write'), (req, res) => {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const sceneId = typeof body.sceneId === 'string' ? body.sceneId.trim().slice(0, 120) : '';
      if (!sceneId) {
        res.status(400).json({ ok: false, error: 'sceneId is required.' });
        return;
      }
      const id = `emb_${crypto.randomBytes(8).toString('hex')}`;
      const record = {
        id,
        sceneId,
        mode: body.mode === 'interactive' ? 'interactive' : 'view',
        createdAt: new Date().toISOString(),
      };
      storage.set('schema_embed_tokens', id, record);
      res.status(201).json({ ok: true, token: record });
    });

    app.delete('/api/embedTokens/:id', ctx.requireAuth('read-write'), (req, res) => {
      const id = String(req.params.id || '').slice(0, 80);
      if (!storage.delete('schema_embed_tokens', id)) {
        res.status(404).json({ ok: false, error: 'Embed token not found.' });
        return;
      }
      res.json({ ok: true });
    });

    // Honest AI endpoint guard when no provider API key is configured
    app.post('/api/ai/workspace', ctx.requireAuth('read-write'), (_req, res) => {
      if (!process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY) {
        res.status(503).json({
          ok: false,
          code: 'AI_NOT_CONFIGURED',
          error: 'No AI provider key configured on this standalone Schema container. Set GEMINI_API_KEY to enable live AI generation.',
        });
        return;
      }
      res.status(501).json({
        ok: false,
        code: 'USE_UNIFIED_AI_GATEWAY',
        error: 'Provider key detected. Configure CALQUE_AI_GATEWAY_URL or run via the unified server for streaming AI generation.',
      });
    });

    registerPhase2DiagramRoutes(app, {
      dataDir: ctx.dataDir,
      requireAuth: ctx.requireAuth,
    });
    registerSchemaPlatformRoutes(app, {
      dataDir: ctx.dataDir,
      requireAuth: ctx.requireAuth,
    });

    app.get('/api/integrations/catalog', (_req, res) => {
      const base = resolveBaseAppUrl();
      res.json({
        ok: true,
        integrations: [
          {
            id: 'github',
            name: 'GitHub',
            category: 'Source Control & Eraserbot',
            description: 'OAuth repository sync, PR architecture monitors, and HMAC webhook updates.',
            configured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
            connected: false,
            accountLabel: null,
            requiredEnv: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'GITHUB_WEBHOOK_SECRET', 'GITHUB_APP_TOKEN'],
            callbackUri: `${base}/auth/callback/github`,
            syncEndpoint: '/api/integrations/github/sync',
          },
          {
            id: 'notion',
            name: 'Notion',
            category: 'Documentation',
            description: 'Push technical RFC docs and live diagram links directly into Notion pages.',
            configured: Boolean(process.env.NOTION_CLIENT_ID && process.env.NOTION_CLIENT_SECRET),
            connected: false,
            accountLabel: null,
            requiredEnv: ['NOTION_CLIENT_ID', 'NOTION_CLIENT_SECRET'],
            callbackUri: `${base}/auth/callback/notion`,
            syncEndpoint: '/api/integrations/notion/sync',
          },
          {
            id: 'confluence',
            name: 'Confluence',
            category: 'Documentation',
            description: 'Publish architecture specs and diagram snapshots to Atlassian Confluence Cloud.',
            configured: Boolean(process.env.CONFLUENCE_CLIENT_ID && process.env.CONFLUENCE_CLIENT_SECRET),
            connected: false,
            accountLabel: null,
            requiredEnv: ['CONFLUENCE_CLIENT_ID', 'CONFLUENCE_CLIENT_SECRET'],
            callbackUri: `${base}/auth/callback/confluence`,
            syncEndpoint: '/api/integrations/confluence/sync',
          },
          {
            id: 'vscode',
            name: 'VS Code Extension',
            category: 'Editor & Local Dev',
            description: 'Local extension in extensions/calque-vscode for .mmd/.calque preview, push/pull, and MCP.',
            configured: true,
            connected: false,
            scaffoldPath: 'extensions/calque-vscode',
            requiredEnv: [],
            callbackUri: null,
            syncEndpoint: '/api/diagramming/render',
          },
        ],
      });
    });
  },
});

const server = service.start();

const shutdown = () => {
  server.close(() => {
    closeAllStorageAdapters();
    process.exit(0);
  });
  setTimeout(() => {
    closeAllStorageAdapters();
    process.exit(0);
  }, 5000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
