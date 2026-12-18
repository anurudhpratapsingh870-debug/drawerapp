import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compilePromptToLinkedSuite,
  injectFlowDemoStressTest,
  injectPlanDemoStressTest,
} from './aiSuiteCompiler';
import { FlowState, lintFlowProcess } from './flowEngine';
import { PlanState, analyzePlanDependencies } from './planEngine';
import { DeckState } from './deckEngine';
import { SAMPLE_PRISMA_SCHEMA } from './architectFileImporters';

test('compilePromptToLinkedSuite produces 4 linked, lint-clean, conflict-free studios with live Deck portals', () => {
  const res = compilePromptToLinkedSuite({
    prompt: 'Build a multi-region Stripe billing & webhook retry pipeline with Postgres ledger',
    folderId: 'folder_arch',
    author: 'Maya R.',
  });

  assert.equal(res.scenes.length, 4);
  assert.equal(res.schemaScene.appType, 'architect');
  assert.equal(res.flowScene.appType, 'flow');
  assert.equal(res.planScene.appType, 'plan');
  assert.equal(res.deckScene.appType, 'deck');

  // Schema should have real compiled elements and DSL
  assert.ok(res.schemaScene.elements.length >= 6);
  assert.match(res.schemaScene.architectDslCode || '', /BillingEngine/);

  // Flow must start at 100/100 calm health
  const flow = res.flowScene.studioData?.flow as FlowState;
  const flowLint = lintFlowProcess(flow);
  assert.equal(flowLint.errorCount, 0);
  assert.equal(flowLint.warningCount, 0);
  assert.equal(flowLint.healthScore, 100);

  // Plan must start with 0 schedule conflicts and backlinks to Schema & Flow
  const plan = res.planScene.studioData?.plan as PlanState;
  const planAnalysis = analyzePlanDependencies(plan.items);
  assert.equal(planAnalysis.conflictEdges.length, 0);
  assert.ok(plan.items.some((i) => i.linkedBoardId === res.schemaScene.id));
  assert.ok(plan.items.some((i) => i.linkedBoardId === res.flowScene.id));

  // Deck must contain live portals wired directly to Schema, Flow, and Plan
  const deck = res.deckScene.studioData?.deck as DeckState;
  const portalIds = deck.slides
    .filter((s) => s.layout === 'portal' && s.portal)
    .map((s) => s.portal!.sceneId);
  assert.deepEqual(portalIds, [res.schemaScene.id, res.flowScene.id, res.planScene.id]);
});

test('compilePromptToLinkedSuite grounds architecture in uploaded Prisma schema and stress helpers inject intentional issues', () => {
  const res = compilePromptToLinkedSuite({
    prompt: 'Enterprise billing tenancy upgrade',
    infraFilename: 'schema.prisma',
    infraCode: SAMPLE_PRISMA_SCHEMA,
  });

  assert.match(res.schemaScene.architectDslCode || '', /PrismaClient > PrimaryDatabase/);
  assert.match(res.schemaScene.architectDslCode || '', /Subscription/);

  // Stress-test helpers intentionally surface lint warnings / schedule conflicts on demand
  const flow = res.flowScene.studioData?.flow as FlowState;
  const stressedFlow = injectFlowDemoStressTest(flow);
  const stressedLint = lintFlowProcess(stressedFlow);
  assert.ok(stressedLint.warningCount >= 1);

  const plan = res.planScene.studioData?.plan as PlanState;
  const stressedPlan = injectPlanDemoStressTest(plan);
  const stressedAnalysis = analyzePlanDependencies(stressedPlan.items);
  assert.ok(stressedAnalysis.conflictEdges.length >= 1);
});
