import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCompactSchemaIconLabel,
  generateArchitectDesignDoc,
} from './architectMapEngine';
import {
  resolveHuddleStickyColorName,
  magicSortStickies,
} from './huddleEngine';
import { createExcalidrawElement } from './excalidrawEngine';
import { createDefaultFlowState, lintFlowProcess } from './flowEngine';
import { computeSugiyamaAutoArrange } from './flowRouting';
import { computeAtlasRelationArcPath, computeRadialMindMapLayout, createDefaultAtlasState } from './atlasEngine';

test('BUG-SCH-007: formatCompactSchemaIconLabel strips redundant vendor prefixes without losing service names', () => {
  assert.equal(formatCompactSchemaIconLabel('AWS Lambda'), 'Lambda');
  assert.equal(formatCompactSchemaIconLabel('Amazon DynamoDB'), 'DynamoDB');
  assert.equal(formatCompactSchemaIconLabel('Azure Cosmos DB'), 'Cosmos DB');
  assert.equal(formatCompactSchemaIconLabel('Google Cloud Pub/Sub'), 'Pub/Sub');
  assert.equal(formatCompactSchemaIconLabel('PostgreSQL'), 'PostgreSQL');
});

test('BUG-SCH-005: generateArchitectDesignDoc pluralizes counts properly and omits empty zero-count buckets', () => {
  const api = createExcalidrawElement({
    type: 'rectangle',
    x: 0,
    y: 0,
    id: 'svc_api',
    width: 180,
    height: 80,
    text: 'API Gateway',
  });
  const db = createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 280,
    y: 0,
    id: 'store_db',
    width: 180,
    height: 80,
    text: 'PostgreSQL DB',
  });
  const erd = createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'erd-table',
    x: 520,
    y: 0,
    id: 'erd_orders',
    width: 220,
    height: 140,
    text: 'orders',
    tableData: {
      rows: [
        ['Column', 'Type'],
        ['id', 'uuid'],
        ['user_id', 'uuid'],
        ['total_cents', 'int'],
      ],
    },
  });
  const edge = createExcalidrawElement({
    type: 'arrow',
    x: 180,
    y: 40,
    id: 'edge_1',
    width: 100,
    height: 0,
    text: 'SQL',
    startBinding: { elementId: 'svc_api', focus: 0, gap: 4 },
    endBinding: { elementId: 'store_db', focus: 0, gap: 4 },
  });

  const md = generateArchitectDesignDoc('Checkout RFC', [api, db, erd, edge]);
  assert.match(md, /\b1 explicit data flow\b/);
  assert.doesNotMatch(md, /\b1 explicit data flows\b/);
  assert.match(md, /\b1 data & messaging store\b/);
  assert.doesNotMatch(md, /\b1 data & messaging stores\b/);
  assert.match(md, /\b1 ERD table\b/);
  assert.match(md, /3 columns/);
  assert.doesNotMatch(md, /\b0 edge\/compute/);
});

test('BUG-HUD-005: resolveHuddleStickyColorName and magicSortStickies use human-readable color names instead of hex codes', () => {
  assert.equal(/#[0-9a-f]{6}/i.test(resolveHuddleStickyColorName('#FEF08A')), false);
  assert.equal(/#[0-9a-f]{6}/i.test(resolveHuddleStickyColorName('#BBF7D0')), false);
  assert.equal(/#[0-9a-f]{6}/i.test(resolveHuddleStickyColorName('#BFDBFE')), false);
  assert.equal(/#[0-9a-f]{6}/i.test(resolveHuddleStickyColorName('#FBCFE8')), false);
  assert.equal(/#[0-9a-f]{6}/i.test(resolveHuddleStickyColorName('#FED7AA')), false);

  const stickies = [
    createExcalidrawElement({ type: 'sticky', x: 40, y: 40, id: 's1', backgroundColor: '#fef08a', text: 'A' }),
    createExcalidrawElement({ type: 'sticky', x: 240, y: 40, id: 's2', backgroundColor: '#bbf7d0', text: 'B' }),
  ];
  const sorted = magicSortStickies(stickies, 'color');
  assert.ok(sorted.headers.length >= 2);
  for (const h of sorted.headers) {
    assert.equal(/#[0-9a-f]{3,6}/i.test(h.text || ''), false, `Unexpected hex label: ${h.text}`);
  }
});

test('BUG-FLW-002 & BUG-FLW-003: computeSugiyamaAutoArrange gives >=64px clearance and default flow health >= 80 with realistic labels', () => {
  const arranged = computeSugiyamaAutoArrange(
    [{ id: 'l1' }],
    [
      { id: 't1', laneId: 'l1', type: 'user_task', x: 0 },
      { id: 'tm', laneId: 'l1', type: 'timer_event', x: 0 },
      { id: 't2', laneId: 'l1', type: 'service_task', x: 0 },
    ],
    [
      { sourceId: 't1', targetId: 'tm' },
      { sourceId: 'tm', targetId: 't2' },
    ]
  );
  const byId = new Map(arranged.map((n) => [n.id, n]));
  const gapTaskToTimer = byId.get('tm')!.x - (byId.get('t1')!.x + 186);
  assert.ok(gapTaskToTimer >= 64, `Expected >=64px clearance before timer node, got ${gapTaskToTimer}px`);

  const flow = createDefaultFlowState();
  const lint = lintFlowProcess(flow);
  assert.ok(lint.healthScore >= 80, `Expected default flow health >= 80, got ${lint.healthScore}`);
  assert.equal(lint.errorCount, 0);
  assert.equal(
    flow.lanes.some((l) => /Actor Lane \d+/.test(l.name)),
    false,
    'Default flow should not contain generic Actor Lane placeholders'
  );
  assert.equal(
    flow.nodes.some((n) => /^(User Task|Message Event|Timer \/ SLA)$/.test(n.label)),
    false,
    'Default flow should not contain duplicate generic placeholder nodes'
  );
});

test('BUG-ATL-001: computeAtlasRelationArcPath routes vertically aligned cross-branch links through outer gutter clear of intermediate cards', () => {
  const state = createDefaultAtlasState();
  const layout = computeRadialMindMapLayout(state);
  const rectMap = new Map(layout.rects.map((r) => [r.nodeId, r]));
  const rel = state.relations?.[0];
  assert.ok(rel, 'Expected seeded cross-branch relation arc in default Atlas state');
  const fromR = rectMap.get(rel!.fromId)!;
  const toR = rectMap.get(rel!.toId)!;
  const route = computeAtlasRelationArcPath(fromR, toR, layout.rects, layout.width);
  assert.equal(route.mode, 'side-gutter');
  assert.ok(route.labelX > Math.max(fromR.x + fromR.w, toR.x + toR.w) || route.labelX < Math.min(fromR.x, toR.x));
  // Ensure label anchor sits outside every intermediate node rect
  for (const r of layout.rects) {
    const insideX = route.labelX > r.x && route.labelX < r.x + r.w;
    const insideY = route.labelY > r.y && route.labelY < r.y + r.h;
    assert.equal(insideX && insideY, false, `Relation label anchor fell inside node ${r.nodeId}`);
  }
});
