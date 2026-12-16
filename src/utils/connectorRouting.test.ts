import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  findNearestMagneticPort,
  computeOrthogonalRouteWithClearance,
  computeConnectorGeometry,
  computeParallelLaneOffset,
  reconcileNewArrowBinding,
} from './connectorRouting';
import { recomputeBoundArrows } from './excalidrawGeometry';

test('findNearestMagneticPort detects shape interior clicks and snaps to logical exit port', () => {
  const box = createExcalidrawElement({
    id: 'box1',
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 120,
    height: 80,
  });

  // Click inside the box, slightly to the right of center (center is x=160, y=140)
  const interiorPoint = { x: 190, y: 140 };
  const port = findNearestMagneticPort(interiorPoint, [box], new Set(), 28);
  assert.ok(port, 'Expected a magnetic port to be found for interior click');
  assert.equal(port!.elementId, 'box1');
  assert.equal(port!.side, 'right');
  assert.equal(port!.isInterior, true);

  // Exterior point within 28px snap radius of top edge (b.minY = 100)
  const nearTopPoint = { x: 160, y: 88 };
  const topPort = findNearestMagneticPort(nearTopPoint, [box], new Set(), 28);
  assert.ok(topPort, 'Expected top port within snap radius');
  assert.equal(topPort!.side, 'top');
});

test('computeOrthogonalRouteWithClearance routes around an intermediate obstacle box', () => {
  const nodeA = createExcalidrawElement({
    id: 'nodeA',
    type: 'rectangle',
    x: 50,
    y: 100,
    width: 80,
    height: 60,
  });

  // Obstacle right in the direct horizontal path between nodeA and nodeB
  const obstacle = createExcalidrawElement({
    id: 'obs1',
    type: 'rectangle',
    x: 180,
    y: 90,
    width: 80,
    height: 80,
  });

  const nodeB = createExcalidrawElement({
    id: 'nodeB',
    type: 'rectangle',
    x: 320,
    y: 100,
    width: 80,
    height: 60,
  });

  // Start at right edge of nodeA (x=130, y=130) and end at left edge of nodeB (x=320, y=130)
  const start = { x: 130, y: 130 };
  const end = { x: 320, y: 130 };

  const route = computeOrthogonalRouteWithClearance(start, end, {
    startPort: 'right',
    endPort: 'left',
    startElementId: 'nodeA',
    endElementId: 'nodeB',
    obstacles: [nodeA, obstacle, nodeB],
    margin: 14,
  });

  assert.ok(route.length >= 4, `Expected elbow detour around obstacle, got ${route.length} points`);

  // Verify that intermediate points detour above or below the obstacle's Y bounds (90 - 14 = 76 or 170 + 14 = 184)
  const detoured = route.some((p) => p.y < 90 || p.y > 170);
  assert.ok(detoured, 'Expected route to detour outside the obstacle vertical bounds');
});

test('reconcileNewArrowBinding clips endpoints to shape boundaries and computes elbow route on pointer up', () => {
  const box1 = createExcalidrawElement({
    id: 'b1',
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 100,
    height: 60,
  });
  const box2 = createExcalidrawElement({
    id: 'b2',
    type: 'rectangle',
    x: 300,
    y: 100,
    width: 100,
    height: 60,
  });

  // Raw draft arrow with mouse points before reconciliation
  const draftArrow = createExcalidrawElement({
    id: 'arr1',
    type: 'arrow',
    x: 140, // inside b1
    y: 130,
    width: 180,
    height: 0,
    arrowRouting: 'elbow',
    points: [
      { x: 0, y: 0 },
      { x: 180, y: 0 },
    ],
    startBinding: { elementId: 'b1', focus: 0, gap: 6, port: 'right' },
    endBinding: { elementId: 'b2', focus: 0, gap: 6, port: 'left' },
  });

  const reconciled = reconcileNewArrowBinding(draftArrow, [box1, box2]);

  // Start anchor must be clipped to right edge of b1 (maxX=200 + gap=6 => 206)
  assert.equal(reconciled.x, 206);
  assert.equal(reconciled.y, 130);

  // End anchor must be clipped to left edge of b2 (minX=300 - gap=6 => 294)
  const endWorldX = reconciled.x + reconciled.points![reconciled.points!.length - 1].x;
  assert.equal(endWorldX, 294);
  assert.ok(reconciled.points!.length >= 2);
});

test('computeParallelLaneOffset offsets multiple connectors between the same node pair', () => {
  const arr1 = createExcalidrawElement({
    id: 'a1',
    type: 'arrow',
    x: 100,
    y: 100,
    width: 100,
    height: 0,
    startBinding: { elementId: 'nodeX', focus: 0, gap: 6 },
    endBinding: { elementId: 'nodeY', focus: 0, gap: 6 },
  });

  const arr2 = createExcalidrawElement({
    id: 'a2',
    type: 'arrow',
    x: 100,
    y: 120,
    width: 100,
    height: 0,
    startBinding: { elementId: 'nodeX', focus: 0, gap: 6 },
    endBinding: { elementId: 'nodeY', focus: 0, gap: 6 },
  });

  const offset1 = computeParallelLaneOffset(arr1, [arr1, arr2]);
  const offset2 = computeParallelLaneOffset(arr2, [arr1, arr2]);

  assert.notEqual(offset1, offset2, 'Parallel connectors must have distinct lane offsets');
  assert.ok(Math.abs(offset1 - offset2) >= 14, 'Parallel connectors should have at least 14px separation');
});

test('recomputeBoundArrows updates elbow paths with obstacles when connected shape moves', () => {
  const boxA = createExcalidrawElement({ id: 'boxA', type: 'rectangle', x: 50, y: 100, width: 80, height: 60 });
  const obs = createExcalidrawElement({ id: 'obs', type: 'rectangle', x: 180, y: 90, width: 80, height: 80 });
  const boxB = createExcalidrawElement({ id: 'boxB', type: 'rectangle', x: 320, y: 100, width: 80, height: 60 });

  const arrow = createExcalidrawElement({
    id: 'arrElbow',
    type: 'arrow',
    x: 130,
    y: 130,
    width: 190,
    height: 0,
    arrowRouting: 'elbow',
    points: [{ x: 0, y: 0 }, { x: 190, y: 0 }],
    startBinding: { elementId: 'boxA', focus: 0, gap: 6, port: 'right' },
    endBinding: { elementId: 'boxB', focus: 0, gap: 6, port: 'left' },
  });

  // Move boxB down by 50px
  const movedBoxB = { ...boxB, y: 150 };
  const updated = recomputeBoundArrows([boxA, obs, movedBoxB, arrow], new Set(['boxB']), {
    obstacles: [boxA, obs, movedBoxB],
  });

  const updatedArrow = updated.find((e) => e.id === 'arrElbow')!;
  assert.ok(updatedArrow);
  assert.equal(updatedArrow.arrowRouting, 'elbow');
  // Must have multiple elbow polyline points, not collapsed to 2
  assert.ok(updatedArrow.points!.length >= 4);
});
