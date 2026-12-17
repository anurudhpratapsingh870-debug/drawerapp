import test from 'node:test';
import assert from 'node:assert/strict';
import { SceneDocument } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';
import { createDefaultFlowState } from './flowEngine';
import { AtlasState, createDefaultAtlasState } from './atlasEngine';
import { PlanState, createDefaultPlanState } from './planEngine';
import { FrameState } from './frameEngine';
import { DeckState } from './deckEngine';
import {
  compileBoardsToDeck,
  getAvailableBridgesForScene,
  promoteAtlasToPlan,
  promoteBoardToAtlas,
  promoteBoardToDeck,
  promoteFlowToSchema,
  promoteFrameToPlan,
  promoteFrameToTrace,
  promoteHuddleToPlan,
  promoteOutageToIncidentPack,
  promoteSchemaToPlan,
  promoteTraceToFrame,
  runCrossAppBridge,
  sendTopVotedToPlan,
} from './crossAppBridgeEngine';

function makeBaseScene(overrides: Partial<SceneDocument>): SceneDocument {
  return {
    id: 'scene_src_1',
    appType: 'sketch',
    title: 'Sample Board',
    folderId: 'folder_arch',
    tags: [],
    updatedAt: 'Just now',
    isFavorite: false,
    author: 'Tester',
    collaboratorsCount: 1,
    elements: [],
    comments: [],
    appState: {
      viewBackgroundColor: '#ffffff',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      gridStyle: 'dots',
      theme: 'light',
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 0,
      hachureGap: 5,
    },
    ...overrides,
  };
}

test('Trace -> Frame converts wireframe shapes into clickable responsive artboards without mutating source', () => {
  const traceScene = makeBaseScene({
    id: 'scene_trace_1',
    appType: 'sketch',
    title: 'Checkout Wireframe',
    elements: [
      createExcalidrawElement({ id: 'el1', type: 'rectangle', x: 0, y: 0, width: 480, height: 50, text: 'Top Navbar' }),
      createExcalidrawElement({ id: 'el2', type: 'rectangle', x: 0, y: 80, width: 480, height: 140, text: 'Hero Banner Pricing' }),
      createExcalidrawElement({ id: 'el3', type: 'rectangle', x: 0, y: 260, width: 160, height: 44, text: 'Submit Order' }),
    ],
  });
  const beforeCount = traceScene.elements.length;

  const res = promoteTraceToFrame(traceScene, 'light');
  assert.equal(res.targetApp, 'frame');
  assert.equal(res.newScene.appType, 'frame');
  assert.equal(traceScene.elements.length, beforeCount);
  const frameData = res.newScene.studioData?.frame as FrameState | undefined;
  assert.ok(frameData);
  assert.equal(frameData.artboards.length, 2);
  assert.equal(frameData.artboards[0].nodes[0].type, 'navbar');
  assert.equal(frameData.artboards[0].nodes[2].type, 'button');
  assert.ok(frameData.edges.length >= 1);
  assert.ok(res.newScene.elements.length > 0);
});

test('Huddle -> Plan converts stickies ranked by votes into sequenced Plan items linked to source', () => {
  const huddleScene = makeBaseScene({
    id: 'scene_huddle_1',
    appType: 'workshop',
    title: 'Q4 Retro',
    elements: [
      createExcalidrawElement({ id: 's1', type: 'sticky', x: 0, y: 0, width: 180, height: 180, text: 'Fix onboarding latency', votes: 1 }),
      createExcalidrawElement({ id: 's2', type: 'sticky', x: 220, y: 0, width: 180, height: 180, text: 'Launch SSO Enterprise', votes: 5 }),
      createExcalidrawElement({ id: 's3', type: 'rectangle', shapeVariant: 'checklist-card', x: 440, y: 0, width: 220, height: 180, text: 'Security Audit Prep', votes: 3 }),
    ],
  });

  const res = promoteHuddleToPlan(huddleScene, 'light');
  assert.equal(res.targetApp, 'plan');
  const planData = res.newScene.studioData?.plan as PlanState | undefined;
  const items = planData?.items || [];
  assert.equal(items.length, 3);
  assert.equal(items[0].title, 'Launch SSO Enterprise');
  assert.equal(items[0].priority, 'p0');
  assert.equal(items[0].linkedBoardId, 'scene_huddle_1');
});

test('Flow -> Schema graduates BPMN lanes, tasks, and edges into obstacle-avoiding orthogonal Schema elements with Verify metadata', () => {
  const flowState = createDefaultFlowState();
  const flowScene = makeBaseScene({
    id: 'scene_flow_1',
    appType: 'flow',
    title: 'Invoice Approval Flow',
    studioData: { flow: flowState },
  });

  const res = promoteFlowToSchema(flowScene, 'light');
  assert.equal(res.targetApp, 'architect');
  assert.equal(res.newScene.appType, 'architect');
  const arrows = res.newScene.elements.filter((e) => e.type === 'arrow');
  assert.ok(arrows.length >= flowState.edges.length);
  assert.ok(arrows.every((a) => Boolean(a.text && a.text.trim().length > 0)), 'Every promoted arrow declares a protocol label');
  assert.ok(res.newScene.elements.some((e) => e.iconKey === 'service'));
  assert.ok(res.newScene.elements.some((e) => e.shapeVariant === 'legend-card'), 'Promoted schema includes a legend card');
  assert.ok(res.newScene.elements.every((e) => e.strokeColor !== '#000000'), 'Promoted elements avoid raw #000000');
  const services = res.newScene.elements.filter((e) => e.shapeVariant === 'c4-container');
  assert.ok(services.every((s) => Boolean(s.ownerName) && Boolean(s.slaMetric)));
});

test('Atlas -> Plan promotes winning decision option first and preserves hierarchy dependencies', () => {
  const atlasState = createDefaultAtlasState();
  const atlasScene = makeBaseScene({
    id: 'scene_atlas_1',
    appType: 'atlas',
    title: 'Platform Strategy',
    studioData: { atlas: atlasState },
  });

  const res = promoteAtlasToPlan(atlasScene, 'light');
  assert.equal(res.targetApp, 'plan');
  const planData = res.newScene.studioData?.plan as PlanState | undefined;
  const items = planData?.items || [];
  assert.ok(items.length >= 4);
  assert.ok(items[0].title.startsWith('★ '));
  assert.ok(items.some((item) => item.dependencies.length > 0));
});

test('Schema -> Plan extracts architecture components and arrow dependencies into Plan items', () => {
  const schemaScene = makeBaseScene({
    id: 'scene_schema_1',
    appType: 'architect',
    title: 'Payments Core',
    elements: [
      createExcalidrawElement({ id: 'n1', type: 'rectangle', x: 0, y: 0, width: 180, height: 80, text: 'API Gateway', shapeVariant: 'c4-container' }),
      createExcalidrawElement({ id: 'n2', type: 'rectangle', x: 260, y: 0, width: 180, height: 80, text: 'Ledger Service', shapeVariant: 'c4-container' }),
      createExcalidrawElement({
        id: 'a1',
        type: 'arrow',
        x: 180,
        y: 40,
        width: 80,
        height: 0,
        startBinding: { elementId: 'n1', focus: 0, gap: 4 },
        endBinding: { elementId: 'n2', focus: 0, gap: 4 },
      }),
    ],
  });

  const res = promoteSchemaToPlan(schemaScene, 'light');
  const planData = res.newScene.studioData?.plan as PlanState | undefined;
  const items = planData?.items || [];
  assert.equal(items.length, 2);
  assert.ok(items[1].dependencies.includes(items[0].id));
});

test('Any board -> Deck, Multi-board -> Deck, and Board -> Atlas work cleanly across all 8 apps', () => {
  const planScene = makeBaseScene({
    id: 'scene_plan_1',
    appType: 'plan',
    title: 'Q3 Release Plan',
    studioData: { plan: createDefaultPlanState() },
  });
  const flowScene = makeBaseScene({
    id: 'scene_flow_2',
    appType: 'flow',
    title: 'Support Triage',
    studioData: { flow: createDefaultFlowState() },
  });

  const deckRes = promoteBoardToDeck(planScene, [planScene, flowScene], 'light');
  assert.equal(deckRes.targetApp, 'deck');
  const deckData = deckRes.newScene.studioData?.deck as DeckState | undefined;
  assert.ok(deckData && deckData.slides.length >= 5);
  assert.ok(deckData.slides.some((s) => s.title.includes('Delivery Health') && s.metrics.some((m) => !m.value.startsWith('0 pts'))));
  assert.ok(deckData.slides.some((s) => s.portal?.sceneId === 'scene_plan_1'));
  assert.ok(deckData.slides.some((s) => s.title.includes('Upcoming Milestones') && s.bullets.some((b) => b.includes('◆'))));

  const multiDeck = compileBoardsToDeck([planScene, flowScene], 'Q3 Executive Bundle', 'dark');
  assert.equal(multiDeck.targetApp, 'deck');
  const multiDeckData = multiDeck.newScene.studioData?.deck as DeckState | undefined;
  assert.ok((multiDeckData?.slides.length || 0) >= 4);

  const atlasRes = promoteBoardToAtlas(planScene, 'light');
  assert.equal(atlasRes.targetApp, 'atlas');
  const atlasData = atlasRes.newScene.studioData?.atlas as AtlasState | undefined;
  assert.equal(atlasData?.nodes[0].backlinkSceneIds[0], 'scene_plan_1');

  assert.ok(getAvailableBridgesForScene(flowScene).some((b) => b.id === 'flow-to-schema'));
  assert.equal(runCrossAppBridge('flow-to-schema', flowScene, [flowScene]).targetApp, 'architect');
});

test('Frame -> Trace promotes artboards and nodes into annotated wireframe rectangles and arrows', () => {
  const frameScene = makeBaseScene({
    id: 'scene_frame_1',
    appType: 'frame',
    title: 'Mobile Onboarding Prototype',
  });
  assert.ok(getAvailableBridgesForScene(frameScene).some((b) => b.id === 'frame-to-trace'));

  const res = promoteFrameToTrace(frameScene, 'light');
  assert.equal(res.targetApp, 'sketch');
  assert.equal(res.newScene.appType, 'sketch');
  assert.match(res.newScene.title, /Sketch & Annotate/);
  assert.ok(res.newScene.elements.length >= 6);
  assert.ok(res.newScene.elements.some((e) => e.type === 'arrow'));

  const viaBridge = runCrossAppBridge('frame-to-trace', frameScene, [frameScene]);
  assert.equal(viaBridge.targetApp, 'sketch');
});

test('sendTopVotedToPlan carries #tags, author owner/reporter, and vote-ranked priorities cleanly', () => {
  const s1 = createExcalidrawElement({
    id: 'top_1',
    type: 'sticky',
    x: 0,
    y: 0,
    width: 180,
    height: 168,
    text: '#Frontend #Urgent Fix sticky sort animation',
    authorName: 'Maya Lin',
    votes: 4,
  });
  const s2 = createExcalidrawElement({
    id: 'top_2',
    type: 'sticky',
    x: 220,
    y: 0,
    width: 180,
    height: 168,
    text: '#backend Speed up snapshot API',
    authorName: 'Devon Park',
    votes: 1,
  });
  const huddleScene = makeBaseScene({
    id: 'scene_huddle_top',
    appType: 'workshop',
    title: 'Sprint Retro',
    elements: [s2, s1],
  });

  const res = sendTopVotedToPlan(huddleScene, huddleScene.elements, 'light');
  assert.equal(res.targetApp, 'plan');
  const planData = res.newScene.studioData?.plan as PlanState | undefined;
  const items = planData?.items || [];
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Fix sticky sort animation');
  assert.deepEqual(items[0].tags, ['frontend', 'urgent']);
  assert.equal(items[0].owner, 'Maya Lin');
  assert.equal(items[0].reporter, 'Maya Lin');
  assert.equal(items[0].priority, 'p0');
  assert.deepEqual(items[1].tags, ['backend']);
  assert.equal(items[1].owner, 'Devon Park');
});

test('Frame -> Plan creates frontend epics, API endpoint tasks, and WCAG remediation tasks', () => {
  const frameScene = makeBaseScene({
    id: 'scene_frame_plan_1',
    appType: 'frame',
    title: 'Checkout Flow',
  });
  assert.ok(getAvailableBridgesForScene(frameScene).some((b) => b.id === 'frame-to-plan'));

  const res = promoteFrameToPlan(frameScene, 'light');
  assert.equal(res.targetApp, 'plan');
  assert.equal(res.newScene.appType, 'plan');
  assert.match(res.newScene.title, /Frontend Tasks/);
  const planData = res.newScene.studioData?.plan as PlanState | undefined;
  const items = planData?.items || [];
  assert.ok(items.length >= 3);
  assert.ok(items.some((i) => i.key.startsWith('FE-')));
  assert.ok(items.some((i) => i.linkedBoardId === 'scene_frame_plan_1'));

  const viaBridge = runCrossAppBridge('frame-to-plan', frameScene, [frameScene]);
  assert.equal(viaBridge.targetApp, 'plan');
});

import { promoteFlowToAtlasSre } from './crossAppBridgeEngine';

test('Flow -> Atlas SRE promotes automated services into Atlas Topology with team owners, SLA metrics, and backlinks', () => {
  const flowState = createDefaultFlowState();
  const flowScene = makeBaseScene({
    id: 'scene_flow_sre_1',
    appType: 'flow',
    title: 'Enterprise KYB Pipeline',
    studioData: { flow: flowState },
  });

  assert.ok(getAvailableBridgesForScene(flowScene).some((b) => b.id === 'flow-to-atlas-sre'));

  const res = promoteFlowToAtlasSre(flowScene, 'light');
  assert.equal(res.bridgeId, 'flow-to-atlas-sre');
  assert.equal(res.targetApp, 'atlas');
  assert.equal(res.newScene.appType, 'atlas');

  const atlasData = res.newScene.studioData?.atlas as AtlasState | undefined;
  assert.ok(atlasData);
  assert.equal(atlasData.viewMode, 'topology');
  const serviceNodes = atlasData.nodes.filter((n) => n.parentId !== null);
  assert.ok(serviceNodes.length >= 2);
  assert.ok(serviceNodes.every((n) => Boolean(n.owner) && Boolean(n.vpcBoundary)));
  assert.ok(serviceNodes.every((n) => (n.slaMetric || '').startsWith('Target p99 <= ')));
  assert.ok(serviceNodes.every((n) => n.backlinkSceneIds.includes('scene_flow_sre_1')));

  const schemaRes = promoteFlowToSchema(flowScene, 'light');
  const schemaServices = schemaRes.newScene.elements.filter((e) => e.shapeVariant === 'c4-container');
  assert.ok(schemaServices.every((s) => Boolean(s.roleLayer)));
});

test('Atlas Outage -> Incident Postmortem Pack creates Deck with Portal plus P0 Remediation Plan, and Schema -> Atlas defaults to Topology view', () => {
  const topoState = createDefaultAtlasState('atlas-service-topology');
  const atlasScene = makeBaseScene({
    id: 'scene_atlas_inc_1',
    appType: 'atlas',
    title: 'Production Core Mesh',
    studioData: { atlas: topoState },
  });

  assert.ok(getAvailableBridgesForScene(atlasScene).some((b) => b.id === 'atlas-incident-pack'));

  const packRes = promoteOutageToIncidentPack(atlasScene, 'light', 'an_db_redis');
  assert.equal(packRes.bridgeId, 'atlas-incident-pack');
  assert.equal(packRes.targetApp, 'deck');
  assert.equal(packRes.newScene.appType, 'deck');
  const deckData = packRes.newScene.studioData?.deck as DeckState | undefined;
  assert.ok(deckData && deckData.slides.length >= 3);
  assert.ok(deckData.slides.some((s) => s.portal?.sceneId === 'scene_atlas_inc_1'));

  assert.ok(packRes.secondaryScenes && packRes.secondaryScenes.length === 1);
  const planScene = packRes.secondaryScenes[0];
  assert.equal(planScene.appType, 'plan');
  const planData = planScene.studioData?.plan as PlanState | undefined;
  assert.ok(planData && planData.items.length >= 2);
  assert.ok(planData.items.some((i) => i.key === 'INC-101' && i.priority === 'p0' && i.linkedBoardId === 'scene_atlas_inc_1'));

  const viaBridge = runCrossAppBridge('atlas-incident-pack', atlasScene, [atlasScene]);
  assert.equal(viaBridge.targetApp, 'deck');
  assert.equal(viaBridge.secondaryScenes?.length, 1);

  // Architect Schema -> Atlas defaults to topology mode
  const schemaScene = makeBaseScene({
    id: 'scene_schema_topo_1',
    appType: 'architect',
    title: 'Ledger System Diagram',
    elements: [
      createExcalidrawElement({ id: 'c1', type: 'rectangle', x: 0, y: 0, width: 180, height: 80, text: 'Auth Edge', shapeVariant: 'c4-container' }),
      createExcalidrawElement({ id: 'c2', type: 'rectangle', x: 260, y: 0, width: 180, height: 80, text: 'Postgres Primary', shapeVariant: 'c4-container' }),
      createExcalidrawElement({
        id: 'edge1',
        type: 'arrow',
        x: 180,
        y: 40,
        width: 80,
        height: 0,
        text: 'TLS',
        startBinding: { elementId: 'c1', focus: 0, gap: 4 },
        endBinding: { elementId: 'c2', focus: 0, gap: 4 },
      }),
    ],
  });
  const schemaToAtlas = promoteBoardToAtlas(schemaScene, 'light');
  const promotedAtlas = schemaToAtlas.newScene.studioData?.atlas as AtlasState | undefined;
  assert.equal(promotedAtlas?.viewMode, 'topology');
  assert.ok((promotedAtlas?.nodes.length || 0) >= 3);
  assert.ok((promotedAtlas?.relations?.length || 0) >= 1);
});



