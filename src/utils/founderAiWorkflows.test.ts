import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  applySelectionAiTransform,
  buildSelectionSummaryContext,
} from './selectionAiEngine';
import {
  autoFixArchitectureIssues,
  evaluateAllVerificationRules,
} from './architectGovernanceEngine';
import {
  compilePromptToLinkedSuite,
  extractLinkedSuitePeers,
} from './aiSuiteCompiler';

describe('Inline Selection AI Engine', () => {
  it('clarifies copy and attaches runtime subtitles in Schema mode', () => {
    const svc = createExcalidrawElement({
      id: 'svc_1',
      type: 'rectangle',
      x: 100,
      y: 120,
      text: 'basically billing service',
      roleLayer: 'Billing Compute',
    });

    const ctx = buildSelectionSummaryContext([svc], [svc], 'pro');
    assert.equal(ctx.count, 1);
    assert.ok(ctx.compactContext.includes('svc_1'));

    const res = applySelectionAiTransform({
      selectedElements: [svc],
      allElements: [svc],
      action: 'clarify',
      workspaceMode: 'pro',
      theme: 'light',
    });
    assert.equal(res.nextElements.length, 1);
    assert.equal(res.nextElements[0].text, 'Billing service');
    assert.equal(res.nextElements[0].subtitle, 'Billing Compute');
  });

  it('expands selected element into connected sibling nodes without overlapping', () => {
    const gw = createExcalidrawElement({
      id: 'gw_1',
      type: 'rectangle',
      iconKey: 'gateway',
      x: 100,
      y: 200,
      width: 180,
      height: 84,
      text: 'API Gateway',
    });

    const res = applySelectionAiTransform({
      selectedElements: [gw],
      allElements: [gw],
      action: 'expand',
      workspaceMode: 'pro',
      theme: 'dark',
    });

    assert.ok(res.createdIds.length >= 2);
    const createdNodes = res.nextElements.filter((el) => res.createdIds.includes(el.id));
    for (const node of createdNodes) {
      assert.ok(node.x > gw.x + gw.width, 'Sibling should spawn cleanly to the right');
    }
    const createdArrows = res.nextElements.filter((el) => el.type === 'arrow');
    assert.equal(createdArrows.length, createdNodes.length);
  });

  it('places expanded sibling nodes below selection when space to the right is occupied', () => {
    const leftSvc = createExcalidrawElement({
      id: 'svc_left',
      type: 'rectangle',
      x: 100,
      y: 200,
      width: 180,
      height: 84,
      text: 'API Gateway',
    });
    const neighborRight = createExcalidrawElement({
      id: 'svc_right',
      type: 'rectangle',
      x: 380,
      y: 190,
      width: 180,
      height: 90,
      text: 'Billing Service',
    });
    const res = applySelectionAiTransform({
      selectedElements: [leftSvc],
      allElements: [leftSvc, neighborRight],
      action: 'expand',
      workspaceMode: 'pro',
      theme: 'light',
    });
    const createdNodes = res.nextElements.filter((el) => res.createdIds.includes(el.id));
    assert.ok(createdNodes.length >= 2);
    for (const node of createdNodes) {
      const overlapsRight =
        node.x < neighborRight.x + neighborRight.width &&
        node.x + node.width > neighborRight.x &&
        node.y < neighborRight.y + neighborRight.height &&
        node.y + node.height > neighborRight.y;
      assert.equal(overlapsRight, false, 'Expanded sibling must not overlap neighbor node');
    }
  });

  it('wires unconnected selected components with protocol labels', () => {
    const a = createExcalidrawElement({
      id: 'n_gw',
      type: 'rectangle',
      iconKey: 'gateway',
      x: 80,
      y: 120,
      text: 'Edge Gateway',
    });
    const b = createExcalidrawElement({
      id: 'n_pg',
      type: 'rectangle',
      iconKey: 'postgres',
      x: 380,
      y: 120,
      text: 'Orders DB',
    });

    const res = applySelectionAiTransform({
      selectedElements: [a, b],
      allElements: [a, b],
      action: 'connect',
      workspaceMode: 'pro',
      theme: 'light',
    });
    assert.equal(res.createdIds.length, 1);
    const arrow = res.nextElements.find((el) => el.id === res.createdIds[0]);
    assert.equal(arrow?.text, 'SQL');
    assert.equal(arrow?.startBinding?.elementId, 'n_gw');
    assert.equal(arrow?.endBinding?.elementId, 'n_pg');
  });
});

describe('Architect Verification Auto-Fix Engine', () => {
  it('resolves unlabeled connectors, missing VPC boundary, Tier-1 owner/SLA & missing legend', () => {
    const svc = createExcalidrawElement({
      id: 'api_1',
      type: 'rectangle',
      iconKey: 'service',
      x: 160,
      y: 180,
      width: 180,
      height: 84,
      text: 'Checkout API',
    });
    const db = createExcalidrawElement({
      id: 'db_1',
      type: 'rectangle',
      iconKey: 'postgres',
      x: 440,
      y: 180,
      width: 180,
      height: 84,
      text: 'Payments DB',
    });
    const edge = createExcalidrawElement({
      id: 'arrow_1',
      type: 'arrow',
      x: 340,
      y: 222,
      width: 100,
      height: 0,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      startBinding: { elementId: 'api_1', focus: 0, gap: 4 },
      endBinding: { elementId: 'db_1', focus: 0, gap: 4 },
      text: '',
    });

    const before = evaluateAllVerificationRules([svc, db, edge]).filter(
      (r) => r.status !== 'pass'
    );
    assert.ok(before.length >= 4, 'Should flag boundary, protocol, owner/SLA, legend issues');

    const fixed = autoFixArchitectureIssues([svc, db, edge], 'light');
    assert.ok(fixed.fixedCount >= 3);

    const after = evaluateAllVerificationRules(fixed.nextElements).filter(
      (r) => r.status !== 'pass' && r.id !== 'rule_resilience'
    );
    assert.equal(after.length, 0, 'Core metadata, boundary, protocol, owner, SLA, and legend checks should pass');
  });
});

describe('4-Studio Linked Suite Peers', () => {
  it('stores suiteLinks on every compiled scene and resolves 4 clickable sibling peers', () => {
    const suite = compilePromptToLinkedSuite({
      prompt: 'Multi-region idempotent Stripe billing engine with Postgres ledger',
    });
    const peersFromDeck = extractLinkedSuitePeers(suite.deckScene, suite.scenes);
    assert.equal(peersFromDeck.length, 4);
    assert.deepEqual(
      peersFromDeck.map((p) => p.label),
      ['Schema', 'Flow', 'Plan', 'Deck']
    );
    assert.equal(peersFromDeck.find((p) => p.label === 'Deck')?.isCurrent, true);

    const peersFromSchema = extractLinkedSuitePeers(suite.schemaScene, suite.scenes);
    assert.equal(peersFromSchema.length, 4);
    assert.equal(peersFromSchema.find((p) => p.label === 'Schema')?.isCurrent, true);
  });
});
