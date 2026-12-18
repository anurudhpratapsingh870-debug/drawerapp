import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  resolveSceneSubApp,
  subAppToComplexityMode,
  complexityModeToSubApp,
  SUB_APP_ORDER,
  CORE_SUB_APP_ORDER,
} from './subAppEngine';
import {
  extractArchitectureModels,
  summarizeModelCounts,
  buildProposalBillOfMaterials,
  evaluateArchitectureRules,
} from './architectGovernanceEngine';

test('Sub-App routing resolves explicit appType and legacy scenes cleanly', () => {
  assert.deepEqual(CORE_SUB_APP_ORDER, ['sketch', 'workshop', 'architect']);
  assert.deepEqual(SUB_APP_ORDER, [
    'sketch',
    'workshop',
    'architect',
    'plan',
    'frame',
    'flow',
    'atlas',
    'deck',
  ]);
  assert.equal(subAppToComplexityMode('architect'), 'pro');
  assert.equal(complexityModeToSubApp('pro'), 'architect');
  assert.equal(complexityModeToSubApp('simple'), 'sketch');

  assert.equal(
    resolveSceneSubApp({
      appType: 'workshop',
      appState: { complexityMode: 'pro' } as never,
      tags: ['Architecture'],
      elements: [],
    }),
    'workshop'
  );

  assert.equal(
    resolveSceneSubApp({
      appState: { complexityMode: 'sketch' } as never,
      tags: [],
      elements: [],
    }),
    'sketch'
  );
});

test('Architect Governance Engine extracts Models, BOM, and Rule checks from canvas elements', () => {
  const vpc = createExcalidrawElement({
    id: 'vpc_1',
    type: 'rectangle',
    shapeVariant: 'vpc-boundary',
    x: 0,
    y: 0,
    width: 600,
    height: 400,
    text: 'Prod VPC · us-east-1',
  });
  const gw = createExcalidrawElement({
    id: 'gw_1',
    type: 'rectangle',
    iconKey: 'gateway',
    x: 40,
    y: 120,
    width: 160,
    height: 70,
    text: 'API Gateway',
    subtitle: 'Envoy · TLS',
    ownerName: 'Core Infra',
  });
  const db = createExcalidrawElement({
    id: 'db_1',
    type: 'rectangle',
    iconKey: 'database',
    x: 320,
    y: 120,
    width: 160,
    height: 70,
    text: 'Primary Postgres',
    subtitle: 'PostgreSQL 16',
  });
  const edge = createExcalidrawElement({
    id: 'edge_1',
    type: 'arrow',
    x: 200,
    y: 155,
    width: 120,
    height: 0,
    text: 'SQL',
    startBinding: { elementId: 'gw_1', focus: 0, gap: 4 },
    endBinding: { elementId: 'db_1', focus: 0, gap: 4 },
  });

  const els = [vpc, gw, db, edge];
  const models = extractArchitectureModels(els);
  assert.equal(models.length, 3);
  assert.equal(models.find((m) => m.elementId === 'gw_1')?.kind, 'Gateway');
  assert.equal(models.find((m) => m.elementId === 'gw_1')?.owner, 'Core Infra');
  assert.equal(models.find((m) => m.elementId === 'db_1')?.connectionCount, 1);

  const summary = summarizeModelCounts(models);
  assert.equal(summary.reduce((acc, s) => acc + s.count, 0), 3);

  const bom = buildProposalBillOfMaterials(els, 'Checkout Core');
  assert.equal(bom.services.length, 1);
  assert.equal(bom.datastores.length, 1);
  assert.equal(bom.boundaries.length, 1);
  assert.equal(bom.connectorsCount, 1);
  assert.ok(bom.defaultProposalMarkdown.includes('Checkout Core'));

  const rules = evaluateArchitectureRules(els);
  assert.equal(rules.length, 7);
  assert.equal(rules.find((r) => r.id === 'rule_boundary')?.status, 'pass');
  assert.equal(rules.find((r) => r.id === 'rule_protocols')?.status, 'pass');
  assert.equal(rules.find((r) => r.id === 'rule_orphans')?.status, 'pass');
  assert.equal(rules.find((r) => r.id === 'rule_secrets')?.status, 'pass');
});
