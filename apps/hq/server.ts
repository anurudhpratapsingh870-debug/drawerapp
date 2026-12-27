import path from 'path';
import {
  CALQUE_APP_MANIFESTS,
  type CalqueAppId,
  type CalqueFederatedSearchResult,
} from '../../packages/contracts/src/index.ts';
import { createCalqueAppServer } from '../../packages/service-kit/src/index.ts';
import { signCalqueSessionToken } from '../../packages/auth-sync/src/index.ts';
import { createAppClient } from '../../packages/sdk/src/index.ts';

function resolveSiblingUrl(appId: CalqueAppId): string {
  const envKey = `${appId.toUpperCase()}_SERVICE_URL`;
  return (process.env[envKey] || `http://localhost:${CALQUE_APP_MANIFESTS[appId].defaultPort}`).replace(/\/+$/, '');
}

const SIBLING_APP_IDS: CalqueAppId[] = [
  'schema',
  'deck',
  'frame',
  'flow',
  'plan',
  'atlas',
  'sketch',
  'workshop',
];

const service = createCalqueAppServer({
  appId: 'hq',
  defaultItemType: 'workspace_note',
  staticDistDir: path.resolve(import.meta.dirname, '..', '..', 'dist'),
  registerCustomRoutes: (app, ctx) => {
    // Public registry of all 9 Calque suite apps and their configured endpoints
    app.get('/api/suite/apps', (_req, res) => {
      res.json({
        ok: true,
        apps: Object.values(CALQUE_APP_MANIFESTS).map((m) => ({
          ...m,
          serviceUrl: m.id === 'hq' ? `http://localhost:${service.port}` : resolveSiblingUrl(m.id),
        })),
      });
    });

    // Live federated health check across all sibling services (gracefully handles offline apps)
    app.get('/api/suite/health', ctx.requireAuth('read'), async (_req, res) => {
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
              error: err instanceof Error ? err.message : 'Unreachable',
            };
          }
        })
      );
      res.json({ ok: true, hqOk: true, apps: checks });
    });

    // Federated REST search across all configured sibling apps using SSO token
    app.get('/api/suite/search', ctx.requireAuth('read'), async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const ssoToken = signCalqueSessionToken({ sub: 'hq_federation', scope: 'read' }, ctx.sessionSecret);
      const results: CalqueFederatedSearchResult[] = await Promise.all(
        SIBLING_APP_IDS.map(async (appId) => {
          const client = createAppClient(appId, {
            baseUrl: resolveSiblingUrl(appId),
            token: ssoToken,
          });
          try {
            const items = await client.listItems(q ? { q } : undefined);
            return { appId, ok: true, items };
          } catch (err) {
            return {
              appId,
              ok: false,
              error: err instanceof Error ? err.message : 'Unreachable',
              items: [],
            };
          }
        })
      );
      res.json({ ok: true, query: q, results });
    });
  },
  extraMcpTools: [
    {
      name: 'hq_list_apps',
      description: 'List all 9 Calque suite apps, their default ports, REST base paths, and MCP endpoints.',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => ({
        ok: true,
        payload: {
          apps: Object.values(CALQUE_APP_MANIFESTS).map((m) => ({
            ...m,
            serviceUrl: m.id === 'hq' ? `http://localhost:${service.port}` : resolveSiblingUrl(m.id),
          })),
        },
      }),
    },
    {
      name: 'hq_search_federated',
      description: 'Search items across all reachable sibling Calque apps over HTTP using SSO.',
      inputSchema: {
        type: 'object',
        properties: { q: { type: 'string' } },
      },
      handler: async (args, ctx) => {
        const q = typeof args.q === 'string' ? args.q.trim() : '';
        const ssoToken = signCalqueSessionToken({ sub: 'hq_mcp_search', scope: 'read' }, ctx.sessionSecret);
        const results = await Promise.all(
          SIBLING_APP_IDS.map(async (appId) => {
            try {
              const client = createAppClient(appId, {
                baseUrl: resolveSiblingUrl(appId),
                token: ssoToken,
              });
              const items = await client.listItems(q ? { q } : undefined);
              return { appId, ok: true, count: items.length, items };
            } catch (err) {
              return {
                appId,
                ok: false,
                error: err instanceof Error ? err.message : 'Unreachable',
                count: 0,
                items: [],
              };
            }
          })
        );
        return { ok: true, payload: { query: q, results } };
      },
    },
    {
      name: 'hq_dispatch_mcp',
      description: 'Dispatch an MCP tool call to any sibling Calque app over its independent /api/mcp endpoint.',
      inputSchema: {
        type: 'object',
        properties: {
          targetAppId: { type: 'string' },
          toolName: { type: 'string' },
          arguments: { type: 'object' },
        },
        required: ['targetAppId', 'toolName'],
      },
      handler: async (args, ctx) => {
        const targetAppId = typeof args.targetAppId === 'string' ? (args.targetAppId.trim() as CalqueAppId) : '';
        const toolName = typeof args.toolName === 'string' ? args.toolName.trim() : '';
        if (!targetAppId || !(targetAppId in CALQUE_APP_MANIFESTS) || targetAppId === 'hq' || !toolName) {
          return { ok: false, code: -32602, message: 'Valid sibling targetAppId and toolName are required.' };
        }
        const ssoToken = signCalqueSessionToken({ sub: 'hq_mcp_router', scope: 'read-write' }, ctx.sessionSecret);
        const client = createAppClient(targetAppId, {
          baseUrl: resolveSiblingUrl(targetAppId),
          token: ssoToken,
        });
        const forwardedArgs =
          args.arguments && typeof args.arguments === 'object' ? (args.arguments as Record<string, unknown>) : {};
        const payload = await client.mcp.callTool(toolName, forwardedArgs);
        return { ok: true, payload: { targetAppId, toolName, result: payload } };
      },
    },
  ],
});

service.start();
