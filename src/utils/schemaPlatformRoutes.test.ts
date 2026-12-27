import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import {
  executeSchemaMcpTool,
  matchMonitorPaths,
  parseYamlModelsToJson,
  postGitHubPrComment,
  verifyGitHubSignature,
} from '../../server/routes/schemaPlatformRoutes.ts';
import { DIAGRAM_CATALOG_TEMPLATES } from '../components/architect/eraser/SchemaDiagramCatalog.tsx';
import { compileArchitectDslToElements } from './architectDslEngine.ts';

test('matchMonitorPaths matches exact paths and folder prefixes', () => {
  assert.equal(matchMonitorPaths(['infra/'], ['infra/main.tf']), true);
  assert.equal(matchMonitorPaths(['infra/'], ['src/index.ts']), false);
  assert.equal(matchMonitorPaths([], ['README.md']), true);
});

test('verifyGitHubSignature validates HMAC-SHA256 strictly and rejects tampering', () => {
  const payload = JSON.stringify({ repository: { full_name: 'org/repo' } });
  const secret = 'test-webhook-secret';
  const validSig = `sha256=${crypto.createHmac('sha256', secret).update(payload).digest('hex')}`;
  assert.equal(verifyGitHubSignature(payload, validSig, secret), true);
  assert.equal(verifyGitHubSignature(payload, 'sha256=deadbeef', secret), false);
  assert.equal(verifyGitHubSignature(payload + ' ', validSig, secret), false);
  assert.equal(verifyGitHubSignature(payload, undefined, secret), false);
});

test('Diagram Catalog templates all compile non-empty valid DSL graphs', () => {
  assert.ok(DIAGRAM_CATALOG_TEMPLATES.length >= 16, 'Catalog should include at least 16 blueprints');
  for (const tpl of DIAGRAM_CATALOG_TEMPLATES) {
    const compiled = compileArchitectDslToElements(tpl.dsl, { manualOverrides: {} });
    assert.ok(
      compiled.elements.length > 0,
      `Catalog template "${tpl.id}" failed to compile any elements`
    );
  }
});

test('parseYamlModelsToJson converts YAML model list to valid JSON array', () => {
  const yaml = [
    '- name: Ingest API',
    '  kind: Gateway',
    '  owner: Data Team',
    '- name: Orders DB',
    '  kind: Datastore',
    '  region: us-west-2',
  ].join('\n');
  const parsed = JSON.parse(parseYamlModelsToJson(yaml)) as Array<Record<string, string>>;
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, 'Ingest API');
  assert.equal(parsed[1].kind, 'Datastore');
  assert.equal(parsed[1].region, 'us-west-2');
});

test('postGitHubPrComment reports unconfigured honestly and handles API success/failure', async () => {
  const unconfigured = await postGitHubPrComment('acme/infra', 42, 'hi', undefined);
  assert.equal(unconfigured.posted, false);
  assert.match(unconfigured.reason || '', /GITHUB_APP_TOKEN/);

  const okFetch = (async () => ({
    ok: true,
    status: 201,
    json: async () => ({ html_url: 'https://github.com/acme/infra/pull/42#issuecomment-1' }),
  })) as unknown as typeof fetch;
  const posted = await postGitHubPrComment('acme/infra', 42, 'hi', 'tok_abc', okFetch);
  assert.equal(posted.posted, true);
  assert.equal(posted.commentUrl, 'https://github.com/acme/infra/pull/42#issuecomment-1');

  const failFetch = (async () => ({ ok: false, status: 403 })) as unknown as typeof fetch;
  const failed = await postGitHubPrComment('acme/infra', 42, 'hi', 'tok_abc', failFetch);
  assert.equal(failed.posted, false);
  assert.match(failed.reason || '', /403/);
});

test('executeSchemaMcpTool executes all 10 MCP tools and rejects invalid inputs', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'calque-mcp-test-'));
  try {
    // 1. upsert_model
    const up = await executeSchemaMcpTool(tmpDir, 'upsert_model', {
      name: 'Billing API',
      kind: 'Service',
      owner: 'Payments',
      region: 'us-east-1',
    });
    assert.equal(up.ok, true);
    const createdModel = (up.payload as { model: { key: string; rev: number }; created: boolean });
    assert.equal(createdModel.created, true);

    // 2. list_models (with filter)
    const lm = await executeSchemaMcpTool(tmpDir, 'list_models', { kind: 'Service' });
    assert.equal(lm.ok, true);
    assert.equal((lm.payload as { count: number }).count, 1);

    // 3. get_model
    const gm = await executeSchemaMcpTool(tmpDir, 'get_model', { key: createdModel.model.key });
    assert.equal(gm.ok, true);
    const gmMissing = await executeSchemaMcpTool(tmpDir, 'get_model', { key: 'does-not-exist' });
    assert.equal(gmMissing.ok, false);
    assert.equal(gmMissing.code, -32004);

    // 4. list_rules (returns starter rules when empty)
    const lr = await executeSchemaMcpTool(tmpDir, 'list_rules', {});
    assert.equal(lr.ok, true);
    assert.ok((lr.payload as { count: number }).count > 0);

    // 5. draft_proposal
    const dp = await executeSchemaMcpTool(tmpDir, 'draft_proposal', {
      title: 'Add Redis Cache',
      summary: 'Reduce DB load',
    });
    assert.equal(dp.ok, true);
    const propId = (dp.payload as { id: string }).id;
    assert.ok(propId);

    // 6. list_proposals
    const lp = await executeSchemaMcpTool(tmpDir, 'list_proposals', {});
    assert.equal(lp.ok, true);
    assert.equal((lp.payload as { count: number }).count, 1);

    // 7. get_bill_of_materials
    const bom = await executeSchemaMcpTool(tmpDir, 'get_bill_of_materials', { proposalId: propId });
    assert.equal(bom.ok, true);
    assert.equal((bom.payload as { proposalId: string }).proposalId, propId);

    // 8. run_review_agent
    const rev = await executeSchemaMcpTool(tmpDir, 'run_review_agent', { proposalId: propId });
    assert.equal(rev.ok, true);
    assert.equal((rev.payload as { evaluatedModels: number }).evaluatedModels, 1);

    // 9. schema_create_monitor
    const cm = await executeSchemaMcpTool(tmpDir, 'schema_create_monitor', {
      name: 'Infra Monitor',
      repo: 'acme/infra',
      prompt: 'Track VPC changes',
    });
    assert.equal(cm.ok, true);

    // 10. schema_list_monitors
    const lmon = await executeSchemaMcpTool(tmpDir, 'schema_list_monitors', {});
    assert.equal(lmon.ok, true);
    assert.equal((lmon.payload as unknown[]).length, 1);

    // Negative: unknown tool & missing required arg
    const badTool = await executeSchemaMcpTool(tmpDir, 'nope', {});
    assert.equal(badTool.ok, false);
    assert.equal(badTool.code, -32601);

    const badArg = await executeSchemaMcpTool(tmpDir, 'upsert_model', {});
    assert.equal(badArg.ok, false);
    assert.equal(badArg.code, -32602);
  } finally {
    const { closeAllStorageAdapters } = await import('../../packages/storage/src/index.ts');
    closeAllStorageAdapters();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
