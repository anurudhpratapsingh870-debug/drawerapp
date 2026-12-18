import test from 'node:test';
import assert from 'node:assert/strict';
import { SceneDocument } from '../types/excalidraw';
import { injectFlowDemoStressTest, injectPlanDemoStressTest, compilePromptToLinkedSuite } from './aiSuiteCompiler';
import { FlowState, lintFlowProcess } from './flowEngine';
import { PlanState, analyzePlanDependencies } from './planEngine';
import { FrameState, auditArtboardAccessibility, createDefaultFrameState, syncFrameToPreviewElements } from './frameEngine';
import { AtlasState, createDefaultAtlasState, syncAtlasToPreviewElements } from './atlasEngine';
import { DeckState, createDefaultDeckState, syncDeckToPreviewElements } from './deckEngine';
import { executeStudioAiSkill, getAiSkillsForStudio, STUDIO_AI_SKILLS } from './studioAiKernel';

function makeBaseScene(overrides: Partial<SceneDocument>): SceneDocument {
  return {
    id: 'scene_test',
    title: 'Test Board',
    folderId: 'folder_arch',
    tags: [],
    updatedAt: 'Just now',
    isFavorite: false,
    author: 'QA Lead',
    collaboratorsCount: 1,
    elements: [],
    appState: {
      viewBackgroundColor: '#ffffff',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      theme: 'light',
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 1,
      hachureGap: 4,
    },
    comments: [],
    versions: [],
    ...overrides,
  };
}

test('STUDIO_AI_SKILLS covers all 8 studios cleanly', () => {
  const studios = ['sketch', 'workshop', 'architect', 'frame', 'flow', 'atlas', 'plan', 'deck'] as const;
  for (const studio of studios) {
    const skills = getAiSkillsForStudio(studio);
    assert.ok(skills.length >= 2, `Expected at least 2 registered AI skills for ${studio}`);
  }
  assert.ok(STUDIO_AI_SKILLS.length >= 20);
});

test('schema-audit-resilience adds missing Gateway/Cache/DLQ guardrails cleanly', () => {
  const scene = makeBaseScene({
    appType: 'architect',
    architectDslCode: 'service_a [shape: service]\ndb_main [shape: db]\nservice_a -> db_main: query',
  });
  const res = executeStudioAiSkill({
    scene,
    skillId: 'schema-audit-resilience',
  });
  assert.equal(res.ok, true);
  assert.equal(res.changedCurrentScene, true);
  assert.match(res.nextScene.architectDslCode || '', /api_gateway/);
  assert.match(res.nextScene.architectDslCode || '', /redis_cache/);
  assert.match(res.nextScene.architectDslCode || '', /dead_letter_queue/);
});

test('flow-auto-heal-100 repairs broken BPMN flow to 100/100 lint health', () => {
  const suite = compilePromptToLinkedSuite({ prompt: 'Checkout Pipeline', folderId: 'folder_arch', author: 'QA' });
  const stressedFlow = injectFlowDemoStressTest(suite.flowScene.studioData!.flow! as FlowState);
  const brokenScene = makeBaseScene({
    appType: 'flow',
    studioData: { flow: stressedFlow },
  });
  assert.ok(lintFlowProcess(stressedFlow).healthScore < 100);

  const res = executeStudioAiSkill({
    scene: brokenScene,
    skillId: 'flow-auto-heal-100',
  });
  assert.equal(res.ok, true);
  const healed = res.nextScene.studioData!.flow! as FlowState;
  assert.equal(lintFlowProcess(healed).healthScore, 100);
});

test('plan-resolve-schedule clears schedule dependency conflicts to zero', () => {
  const suite = compilePromptToLinkedSuite({ prompt: 'SSO Launch', folderId: 'folder_arch', author: 'QA' });
  const stressedPlan = injectPlanDemoStressTest(suite.planScene.studioData!.plan! as PlanState);
  assert.ok(analyzePlanDependencies(stressedPlan.items).conflictEdges.length > 0);

  const brokenPlanScene = makeBaseScene({
    appType: 'plan',
    studioData: { plan: stressedPlan },
  });
  const res = executeStudioAiSkill({
    scene: brokenPlanScene,
    skillId: 'plan-resolve-schedule',
  });
  assert.equal(res.ok, true);
  const planState = res.nextScene.studioData!.plan! as PlanState;
  assert.equal(analyzePlanDependencies(planState.items).conflictEdges.length, 0);
});

test('frame-wcag-autofix remediates low contrast UI nodes cleanly', () => {
  const frameState = createDefaultFrameState();
  // Force a failing contrast node (#d4d4d8 on #ffffff)
  frameState.artboards[0].nodes[0] = {
    ...frameState.artboards[0].nodes[0],
    fill: '#ffffff',
    textColor: '#d4d4d8',
  };
  const scene = makeBaseScene({
    appType: 'frame',
    elements: syncFrameToPreviewElements('UI Kit', frameState),
    studioData: { frame: frameState },
  });
  assert.ok(auditArtboardAccessibility(frameState.artboards[0], frameState.tokens).failCount > 0);

  const res = executeStudioAiSkill({ scene, skillId: 'frame-wcag-autofix' });
  assert.equal(res.ok, true);
  const frameData = res.nextScene.studioData!.frame! as FrameState;
  const fixedAb = frameData.artboards[0];
  assert.equal(auditArtboardAccessibility(fixedAb, frameData.tokens).failCount, 0);
});

test('atlas-expand-pillars and deck-attach-portals work cleanly and spawn/link boards', () => {
  const atlasState = createDefaultAtlasState();
  const atlasScene = makeBaseScene({
    id: 'sc_atlas',
    appType: 'atlas',
    elements: syncAtlasToPreviewElements('Strategy', atlasState),
    studioData: { atlas: atlasState },
  });
  const atlasRes = executeStudioAiSkill({ scene: atlasScene, skillId: 'atlas-expand-pillars' });
  const nextAtlas = atlasRes.nextScene.studioData!.atlas! as AtlasState;
  assert.ok(nextAtlas.nodes.length > atlasState.nodes.length);

  const deckState = createDefaultDeckState();
  const deckScene = makeBaseScene({
    id: 'sc_deck',
    appType: 'deck',
    elements: syncDeckToPreviewElements('Exec Review', deckState),
    studioData: { deck: deckState },
  });
  const planBoard = makeBaseScene({ id: 'sc_plan_custom_test_99', appType: 'plan', title: 'Q4 Engineering Plan' });
  const deckRes = executeStudioAiSkill({
    scene: deckScene,
    allScenes: [deckScene, planBoard],
    skillId: 'deck-attach-portals',
  });
  const nextDeck = deckRes.nextScene.studioData!.deck! as DeckState;
  assert.ok(nextDeck.slides.length > deckState.slides.length);
});

test('bridge skills like flow-derive-schema spawn target studio board cleanly', () => {
  const suite = compilePromptToLinkedSuite({ prompt: 'Billing Pipeline', folderId: 'folder_arch', author: 'QA' });
  const flowScene = suite.flowScene;
  const bridgeRes = executeStudioAiSkill({
    scene: flowScene,
    skillId: 'flow-derive-schema',
  });
  assert.equal(bridgeRes.ok, true);
  assert.ok(bridgeRes.spawnedScene, 'Expected spawned SceneDocument');
  assert.equal(bridgeRes.changedCurrentScene, false);
});
