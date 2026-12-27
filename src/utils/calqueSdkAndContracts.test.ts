import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CALQUE_APP_MANIFESTS,
  CALQUE_CONTRACT_VERSION,
  CALQUE_REST_ROUTES,
  buildCrossAppEmbedContract,
  buildCrossAppUrl,
  validateMcpJsonRpcEnvelope,
} from '../../packages/contracts/src/index.ts';
import { CalqueApiError, createAppClient, createCalqueClient, createSuiteClient } from '../../packages/sdk/src/index.ts';
import {
  extractBearerToken,
  hasRequiredScope,
  signCalqueSessionToken,
  verifyCalqueSessionToken,
} from '../../packages/auth-sync/src/index.ts';
import {
  computeCanvasBounds,
  computeCanvasSnapshotDelta,
  computeViewportFit,
} from '../../packages/canvas-engine/src/index.ts';

test('CALQUE_APP_MANIFESTS registers all 9 workspace apps with unique default ports', () => {
  const apps = Object.values(CALQUE_APP_MANIFESTS);
  assert.equal(apps.length, 9);
  const ports = new Set(apps.map((a) => a.defaultPort));
  assert.equal(ports.size, 9, 'Every app must own a distinct default port');
  assert.equal(CALQUE_APP_MANIFESTS.schema.mcpEndpoint, CALQUE_REST_ROUTES.mcp);
});

test('buildCrossAppUrl and buildCrossAppEmbedContract generate canonical deep links', () => {
  assert.equal(
    buildCrossAppUrl('schema', 'scene_123', { editorMode: 'canvas' }),
    '/app/schema/files/scene_123/canvas'
  );
  assert.equal(
    buildCrossAppUrl('deck', 'deck_1', { baseOrigin: 'https://calque.example' }),
    'https://calque.example/app/deck?scene=deck_1'
  );
  const embed = buildCrossAppEmbedContract(
    { appId: 'schema', entityType: 'file', entityId: 'scene_123', title: 'Core VPC' },
    'deck',
    { baseOrigin: 'https://calque.example', mode: 'interactive' }
  );
  assert.equal(embed.contractVersion, CALQUE_CONTRACT_VERSION);
  assert.equal(embed.targetAppId, 'deck');
  assert.ok(embed.embedUrl.includes('/embed/scene_123'));
  assert.ok(embed.openUrl.includes('/app/schema/files/scene_123'));
});

test('validateMcpJsonRpcEnvelope accepts valid JSON-RPC 2.0 and rejects malformed payloads', () => {
  const good = validateMcpJsonRpcEnvelope({ jsonrpc: '2.0', id: 7, method: 'tools/list' });
  assert.equal(good.ok, true);
  assert.equal(validateMcpJsonRpcEnvelope(null).ok, false);
  assert.equal(validateMcpJsonRpcEnvelope({ jsonrpc: '1.0', method: 'x' }).ok, false);
  assert.equal(validateMcpJsonRpcEnvelope({ jsonrpc: '2.0', method: '  ' }).ok, false);
});

test('CalqueClient calls REST and MCP endpoints with auth headers and raises CalqueApiError cleanly', async () => {
  const seen: Array<{ url: string; auth?: string; method?: string }> = [];
  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers = (init?.headers || {}) as Record<string, string>;
    seen.push({ url, auth: headers.Authorization, method: init?.method });
    if (url.endsWith('/api/health')) {
      return new Response(
        JSON.stringify({ ok: true, status: 'ok', storageReady: true, timestamp: '2026-12-26T00:00:00Z' }),
        { status: 200 }
      );
    }
    if (url.endsWith('/api/mcp')) {
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          result: { content: [{ type: 'text', text: JSON.stringify({ count: 3, models: [] }) }] },
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }) as unknown as typeof fetch;

  const client = createCalqueClient({
    baseUrl: 'http://localhost:3101/',
    token: 'tok_test',
    fetchImpl: mockFetch,
  });

  const health = await client.health();
  assert.equal(health.ok, true);
  assert.equal(seen[0].url, 'http://localhost:3101/api/health');
  assert.equal(seen[0].auth, 'Bearer tok_test');

  const res = await client.mcp.callTool<{ count: number }>('list_models', { kind: 'Service' });
  assert.equal(res.count, 3);

  await assert.rejects(
    () => client.listMonitors(),
    (err: unknown) => err instanceof CalqueApiError && err.status === 401
  );

  // Also test createSuiteClient default port wiring
  const suite = createSuiteClient({ token: 'tok_suite' });
  assert.equal(suite.hq.baseUrl, 'http://localhost:3100');
  assert.equal(suite.schema.baseUrl, 'http://localhost:3101');
  assert.equal(suite.deck.baseUrl, 'http://localhost:3102');
  assert.equal(suite.workshop.baseUrl, 'http://localhost:3108');
  assert.ok(createAppClient('plan', { baseUrl: 'http://localhost:3105' }).baseUrl === 'http://localhost:3105');
});

test('@calque/auth-sync signs, verifies, rejects tampering/expiry, and ranks scopes strictly', () => {
  const secret = 'test-sso-secret';
  const tok = signCalqueSessionToken({ sub: 'user_42', scope: 'read-write' }, secret);
  assert.equal(extractBearerToken(`Bearer ${tok}`), tok);
  assert.equal(extractBearerToken('Basic abc'), '');
  const claims = verifyCalqueSessionToken(tok, secret);
  assert.equal(claims?.sub, 'user_42');
  assert.equal(claims?.scope, 'read-write');
  assert.equal(verifyCalqueSessionToken(tok, 'wrong-secret'), null);
  assert.equal(verifyCalqueSessionToken(tok.slice(0, -2) + 'xx', secret), null);
  const expired = signCalqueSessionToken({ sub: 'u', scope: 'read', ttlMs: -1000 }, secret);
  assert.equal(verifyCalqueSessionToken(expired, secret), null);
  assert.equal(hasRequiredScope('admin', 'read-write'), true);
  assert.equal(hasRequiredScope('read', 'read-write'), false);
});

test('@calque/canvas-engine computes bounds, fit viewport, and snapshot deltas cleanly', () => {
  const els = [
    { id: 'a', type: 'rectangle', x: 100, y: 50, width: 200, height: 100 },
    { id: 'b', type: 'rectangle', x: 400, y: 200, width: 100, height: 150 },
    { id: 'del', type: 'rectangle', x: 9999, y: 9999, width: 50, height: 50, isDeleted: true },
  ];
  const bounds = computeCanvasBounds(els);
  assert.ok(bounds);
  assert.equal(bounds.minX, 100);
  assert.equal(bounds.maxX, 500);
  assert.equal(bounds.width, 400);
  assert.equal(bounds.height, 300);
  const vp = computeViewportFit(bounds, 1000, 800, 50);
  assert.ok(vp.zoom > 0.15 && vp.zoom <= 2);

  const delta = computeCanvasSnapshotDelta(els, [els[0], { id: 'c', type: 'ellipse', x: 0, y: 0, width: 10, height: 10 }]);
  assert.deepEqual(delta.addedIds, ['c']);
  assert.deepEqual(delta.removedIds, ['b']);
  assert.equal(delta.unchangedCount, 1);
});
