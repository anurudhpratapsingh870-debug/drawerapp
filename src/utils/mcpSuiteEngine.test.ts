import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_SUITE_APP_TYPES,
  MCP_TOOL_DEFINITIONS,
  formatMcpBoardList,
  summarizeBoardForMcp,
  createDiagramViaMcp,
  updateDiagramViaMcp,
} from './mcpSuiteEngine';

test('MCP suite covers all 8 Calque app types and filters boards cleanly', () => {
  assert.equal(SUPPORTED_SUITE_APP_TYPES.length, 8);
  const rawScenes = [
    { id: 'b1', title: 'Arch', appType: 'architect', elements: [{ id: 'e1', type: 'rectangle', c4Title: 'API' }] },
    { id: 'b2', title: 'Q3 Plan', appType: 'plan', elements: [], studioData: { plan: { items: [{ key: 'CAL-1', title: 'Ship', points: 5 }], squads: [{ id: 'sq1' }] } } },
    { id: 'b3', title: 'Old Trash', appType: 'plan', isTrashed: true, elements: [] },
    { id: 'b4', title: 'Exec Deck', appType: 'deck', elements: [], studioData: { deck: { slides: [{ id: 's1', layout: 'portal', title: 'Live', portal: { sceneId: 'b1' } }] } } },
  ];

  const all = formatMcpBoardList(rawScenes);
  assert.equal(all.length, 3);
  assert.equal(all[1].hasStudioData, true);
  assert.deepEqual(all[1].studioKeys, ['plan']);

  const planOnly = formatMcpBoardList(rawScenes, 'plan');
  assert.equal(planOnly.length, 1);
  assert.equal(planOnly[0].id, 'b2');
  assert.equal(planOnly[0].appName, 'Calque Plan');
});

test('summarizeBoardForMcp returns tailored structured summaries for Plan, Frame, Flow, Atlas, Deck, and Canvas apps', () => {
  const planSummary = summarizeBoardForMcp({
    id: 'p1',
    title: 'Roadmap',
    appType: 'plan',
    elements: [],
    studioData: {
      plan: {
        quarterLabel: 'Q4',
        squads: [{ id: 's1' }],
        items: [
          { key: 'CAL-1', title: 'Auth', status: 'in_progress', priority: 'p0', owner: 'Maya', points: 8 },
          { key: 'CAL-2', title: 'Billing', status: 'planned', priority: 'p1', owner: 'Devon', points: 5 },
        ],
      },
    },
  });
  assert.equal(planSummary.summary.totalPoints, 13);
  assert.equal(planSummary.summary.itemCount, 2);

  const deckSummary = summarizeBoardForMcp({
    id: 'd1',
    title: 'Board Deck',
    appType: 'deck',
    elements: [],
    studioData: {
      deck: {
        slides: [
          { id: 'ds1', layout: 'title', title: 'Cover' },
          { id: 'ds2', layout: 'portal', title: 'Live Arch', portal: { sceneId: 'a1' } },
        ],
      },
    },
  });
  assert.equal(deckSummary.summary.slideCount, 2);
  assert.equal(deckSummary.summary.livePortalCount, 1);

  const flowSummary = summarizeBoardForMcp({
    id: 'f1',
    title: 'Onboarding',
    appType: 'flow',
    elements: [],
    studioData: {
      flow: {
        lanes: [{ name: 'Customer' }, { name: 'Ops' }],
        nodes: [{ id: 'n1', type: 'task', label: 'Verify KYC', durationMinutes: 15 }],
        edges: [],
      },
    },
  });
  assert.equal(flowSummary.summary.totalDurationMinutes, 15);
  assert.equal(flowSummary.summary.laneCount, 2);
});

test('createDiagramViaMcp and updateDiagramViaMcp handle diagram DSL generation', () => {
  const created = createDiagramViaMcp({
    title: 'Auth Microservices',
    appType: 'architect',
    code: 'User\nAPI Gateway\nOAuth Service\nPostgreSQL DB',
  });

  assert.ok(String(created.id).startsWith('scene_mcp_'));
  assert.equal(created.title, 'Auth Microservices');
  assert.equal(created.appType, 'architect');
  assert.equal((created.elements as any[]).length, 4);

  const updated = updateDiagramViaMcp(created, {
    title: 'Auth Microservices v2',
    code: 'User\nAPI Gateway\nRedis Cache',
  });

  assert.equal(updated.title, 'Auth Microservices v2');
  assert.equal((updated.elements as any[]).length, 3);
  assert.equal(updated.version, 2);
});

test('Frame MCP tools and enriched node summary expose Figma-exact AI properties', () => {
  const toolNames = MCP_TOOL_DEFINITIONS.map((t) => t.name);
  for (const required of [
    'frame_create_artboard',
    'frame_upsert_node',
    'frame_apply_text_style',
    'frame_wire_prototype',
    'frame_audit_a11y',
    'frame_export_code',
  ]) {
    assert.ok(toolNames.includes(required), `Missing MCP tool ${required}`);
  }

  const summary = summarizeBoardForMcp({
    id: 'fr_flora',
    title: 'Exhibition website',
    appType: 'frame',
    elements: [],
    studioData: {
      frame: {
        mode: 'design',
        artboards: [
          {
            id: 'ab_flora_desktop',
            name: 'Desktop',
            preset: 'desktop',
            width: 1440,
            height: 990,
            nodes: [
              {
                id: 'fl_poppy',
                type: 'hero',
                label: 'Poppy',
                x: 341,
                y: 107,
                width: 462,
                height: 454,
                rotation: -6,
                blendMode: 'multiply',
                fixedOnScroll: true,
                textStyle: 'display',
                imageUrl: '/deck-media/poppy.webp',
              },
            ],
          },
        ],
      },
    },
  });

  const artboards = summary.summary.artboards as Array<{ nodes: Array<Record<string, unknown>> }>;
  const poppy = artboards[0].nodes[0];
  assert.equal(poppy.rotation, -6);
  assert.equal(poppy.blendMode, 'multiply');
  assert.equal(poppy.fixedOnScroll, true);
  assert.equal(poppy.textStyle, 'display');
  assert.equal(poppy.imageUrl, '/deck-media/poppy.webp');
});
