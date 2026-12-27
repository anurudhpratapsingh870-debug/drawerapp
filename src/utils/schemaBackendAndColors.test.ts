import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { deriveDiagramSurface } from './schemaColorEngine.ts';
import { convertDslToFreeformDiagram, renderDiagramToSvg } from './dslFacade.ts';
import { resolveDiagramColor } from './freeformDiagramEngine.ts';
import { verifyGitHubSignature } from '../../server/routes/schemaPlatformRoutes.ts';
import crypto from 'node:crypto';

test('Schema monochrome defaults: white and unset colors never turn blue', () => {
  const sWhite = deriveDiagramSurface('white', { variant: 'pastel', theme: 'light' });
  assert.equal(sWhite.shapeFill, '#FFFFFF');
  assert.equal(sWhite.groupFill, '#FFFFFF');
  assert.equal(sWhite.text, '#242424');

  const sHexWhite = deriveDiagramSurface('#ffffff', { variant: 'pastel', theme: 'light' });
  assert.equal(sHexWhite.shapeFill, '#FFFFFF');

  const sUnset = deriveDiagramSurface('', { variant: 'pastel', theme: 'light' });
  assert.equal(sUnset.shapeFill, '#FFFFFF');

  const sUnknown = deriveDiagramSurface('unknown-brand', { variant: 'pastel', theme: 'light' });
  assert.equal(sUnknown.shapeFill, '#FFFFFF');

  const ff = convertDslToFreeformDiagram('title Clean\nEdge {\n  API [icon: gateway]\n}\nAPI > DB: SQL');
  assert.equal(ff.elements.find((e) => e.tag === 'Group')?.color, 'white');
  assert.equal(ff.elements.find((e) => e.tag === 'Shape')?.color, 'white');

  const svg = renderDiagramToSvg('cloud-architecture-diagram', { code: 'title Clean\nA > B: HTTPS' });
  assert.ok(!svg.includes('#dbeafe'), 'Default SVG must not render baby-blue #dbeafe fill');
  assert.ok(svg.includes('#ffffff'), 'Default SVG should render crisp #ffffff nodes');

  assert.equal(resolveDiagramColor(undefined, 'light').fill, '#ffffff');
});

test('GitHub HMAC signature verifies raw request bytes strictly', () => {
  const secret = 'whsec_test_12345';
  const raw = '{ "repository": { "full_name": "acme/api" } }';
  const validSig = `sha256=${crypto.createHmac('sha256', secret).update(raw).digest('hex')}`;
  assert.equal(verifyGitHubSignature(raw, validSig, secret), true);
  // Key/whitespace re-serialization fails HMAC — proving rawBody is essential
  assert.equal(verifyGitHubSignature(JSON.stringify(JSON.parse(raw)), validSig, secret), false);
  assert.equal(verifyGitHubSignature(raw, 'sha256=bad', secret), false);
});

test('Schema API token SHA-256 verification path handles valid/invalid tokens cleanly', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'calque-schema-tok-'));
  try {
    const { verifySchemaApiToken } = await import('../../server/routes/schemaPlatformRoutes.ts');
    const secret = 'cs_test_secret_token_value';
    const hash = crypto.createHash('sha256').update(secret).digest('hex');
    await fs.writeFile(
      path.join(tmpDir, 'schema-platform.json'),
      JSON.stringify({
        monitors: [],
        runs: [],
        seenDeliveries: [],
        tokens: [
          {
            id: 'tok_1',
            label: 'CI Test',
            prefix: secret.slice(0, 10),
            tokenHash: hash,
            scope: 'read-write',
            createdAt: new Date().toISOString(),
          },
          {
            id: 'tok_exp',
            label: 'Expired',
            prefix: 'cs_expired',
            tokenHash: crypto.createHash('sha256').update('cs_expired_tok').digest('hex'),
            scope: 'read',
            expiresAt: '2020-01-01T00:00:00.000Z',
            createdAt: '2019-01-01T00:00:00.000Z',
          },
        ],
      }),
      'utf8'
    );
    const ok = await verifySchemaApiToken(tmpDir, secret);
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.token.scope, 'read-write');

    const bad = await verifySchemaApiToken(tmpDir, 'cs_wrong');
    assert.equal(bad.ok, false);

    const expired = await verifySchemaApiToken(tmpDir, 'cs_expired_tok');
    assert.equal(expired.ok, false);
  } finally {
    const { closeAllStorageAdapters } = await import('../../packages/storage/src/index.ts');
    closeAllStorageAdapters();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
