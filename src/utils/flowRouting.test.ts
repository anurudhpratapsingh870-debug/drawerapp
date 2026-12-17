import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFlowEdgeRoute, computeSugiyamaAutoArrange, FlowNodeRect } from './flowRouting';

test('computeFlowEdgeRoute honors circular/diamond shape contours and >= 26px diamond corner label clearance', () => {
  const startCircle: FlowNodeRect = {
    id: 'start',
    x: 60,
    y: 120,
    w: 40,
    h: 40,
    shape: 'circle',
  };
  const gatewayDiamond: FlowNodeRect = {
    id: 'gw',
    x: 240,
    y: 102,
    w: 120,
    h: 76,
    shape: 'diamond',
  };
  const taskRect: FlowNodeRect = {
    id: 'task',
    x: 470,
    y: 101,
    w: 186,
    h: 78,
    shape: 'rect',
  };

  const toGw = computeFlowEdgeRoute(startCircle, gatewayDiamond, [startCircle, gatewayDiamond, taskRect]);
  assert.equal(toGw.isBackward, false);
  assert.equal(toGw.points[0].x, 100); // exact right edge of 40px circle at x=60
  assert.equal(toGw.points[toGw.points.length - 1].x, 240); // left vertex of diamond

  const fromGw = computeFlowEdgeRoute(gatewayDiamond, taskRect, [startCircle, gatewayDiamond, taskRect], {
    outIndex: 0,
    outCount: 2,
  });
  const diamondCorners = [
    { x: gatewayDiamond.x + gatewayDiamond.w / 2, y: gatewayDiamond.y },
    { x: gatewayDiamond.x + gatewayDiamond.w, y: gatewayDiamond.y + gatewayDiamond.h / 2 },
    { x: gatewayDiamond.x + gatewayDiamond.w / 2, y: gatewayDiamond.y + gatewayDiamond.h },
    { x: gatewayDiamond.x, y: gatewayDiamond.y + gatewayDiamond.h / 2 },
  ];
  for (const corner of diamondCorners) {
    const dist = Math.hypot(fromGw.labelX - corner.x, fromGw.labelY - corner.y);
    assert.ok(dist >= 26, `Expected label clearance >= 26px from diamond corner, got ${dist.toFixed(1)}px`);
  }
});

test('computeFlowEdgeRoute routes cross-pool message flows vertically when nodes align horizontally', () => {
  const src: FlowNodeRect = { id: 'a', x: 300, y: 100, w: 186, h: 78, shape: 'rect' };
  const dst: FlowNodeRect = { id: 'b', x: 310, y: 340, w: 186, h: 78, shape: 'rect' };
  const route = computeFlowEdgeRoute(src, dst, [src, dst], { isCrossPool: true });
  assert.equal(route.isBackward, false);
  assert.equal(route.points[0].y, src.y + src.h);
  assert.equal(route.points[route.points.length - 1].y, dst.y);
});

test('computeSugiyamaAutoArrange orders DAG layers left-to-right, avoids same-lane collisions, and keeps docked boundary events attached', () => {
  const lanes = [{ id: 'l1' }, { id: 'l2' }];
  const nodes = [
    { id: 'end', laneId: 'l1', type: 'end', x: 60 },
    { id: 'taskA', laneId: 'l1', type: 'user_task', x: 60 },
    { id: 'taskB', laneId: 'l1', type: 'service_task', x: 60 },
    { id: 'start', laneId: 'l1', type: 'start', x: 900 },
    {
      id: 'bnd',
      laneId: 'l2',
      type: 'boundary_sla_event',
      x: 20,
      attachedToNodeId: 'taskA',
      attachedOffsetPct: 0.78,
    },
  ];
  const edges = [
    { sourceId: 'start', targetId: 'taskA' },
    { sourceId: 'taskA', targetId: 'taskB' },
    { sourceId: 'taskB', targetId: 'end' },
  ];

  const arranged = computeSugiyamaAutoArrange(lanes, nodes, edges);
  const byId = new Map(arranged.map((n) => [n.id, n]));

  assert.ok(byId.get('start')!.x < byId.get('taskA')!.x);
  assert.ok(byId.get('taskA')!.x < byId.get('taskB')!.x);
  assert.ok(byId.get('taskB')!.x < byId.get('end')!.x);

  const bnd = byId.get('bnd')!;
  const host = byId.get('taskA')!;
  assert.equal(bnd.laneId, host.laneId);
  assert.equal(bnd.x, Math.round(host.x + 186 * 0.78 - 18));
});
