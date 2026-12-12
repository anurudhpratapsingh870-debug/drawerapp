import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  VELUM_SHORTCUT_CATALOG,
  filterShortcuts,
  nudgeElements,
  constrainDragAxis,
  snapLineEndpointAngle,
  computeFitBoundsViewport,
  cycleNextElementId,
} from './shortcuts';

test('filterShortcuts filters accurately by category and search query', () => {
  const mouseItems = filterShortcuts(VELUM_SHORTCUT_CATALOG, '', 'mouse');
  assert.ok(mouseItems.length >= 12);
  assert.ok(mouseItems.every((item) => item.category === 'mouse'));

  const wheelMatches = filterShortcuts(VELUM_SHORTCUT_CATALOG, 'wheel', 'all');
  assert.ok(wheelMatches.some((item) => item.id === 'mouse-wheel-zoom'));
  assert.ok(wheelMatches.some((item) => item.id === 'mouse-wheel-pan'));
});

test('nudgeElements moves unlocked selected elements and skips locked ones', () => {
  const rect = createExcalidrawElement({ id: 'n1', type: 'rectangle', x: 100, y: 200, width: 80, height: 60 });
  const locked = createExcalidrawElement({
    id: 'n2',
    type: 'rectangle',
    x: 300,
    y: 200,
    width: 80,
    height: 60,
    locked: true,
  });

  const nudged = nudgeElements([rect, locked], ['n1', 'n2'], 10, -10);
  assert.equal(nudged[0].x, 110);
  assert.equal(nudged[0].y, 190);
  assert.equal(nudged[1].x, 300);
  assert.equal(nudged[1].y, 200);
});

test('constrainDragAxis and snapLineEndpointAngle constrain movement and angles cleanly', () => {
  assert.deepEqual(constrainDragAxis(84, 19), { x: 84, y: 0 });
  assert.deepEqual(constrainDragAxis(12, -55), { x: 0, y: -55 });

  // Vector near 45 degrees snaps cleanly so |dx| === |dy|
  const snapped45 = snapLineEndpointAngle(100, 96);
  assert.equal(Math.abs(snapped45.x), Math.abs(snapped45.y));

  // Vector near horizontal snaps y to 0
  const snapped0 = snapLineEndpointAngle(120, 4);
  assert.equal(snapped0.y, 0);
});

test('computeFitBoundsViewport centers bounds within clamped zoom', () => {
  const fit = computeFitBoundsViewport(
    { minX: 0, minY: 0, maxX: 800, maxY: 400, width: 800, height: 400, centerX: 400, centerY: 200 },
    1440,
    900
  );
  assert.ok(fit.zoom >= 0.25 && fit.zoom <= 2.5);
  assert.equal(Math.round(fit.scrollX + 400 * fit.zoom), 720);
  assert.equal(Math.round(fit.scrollY + 200 * fit.zoom), 450);
});

test('cycleNextElementId cycles forward and reverse skipping locked nodes', () => {
  const a = createExcalidrawElement({ id: 'a', type: 'rectangle', x: 0, y: 0 });
  const bLocked = createExcalidrawElement({ id: 'b', type: 'rectangle', x: 100, y: 0, locked: true });
  const c = createExcalidrawElement({ id: 'c', type: 'ellipse', x: 200, y: 0 });

  assert.equal(cycleNextElementId([a, bLocked, c], [], false), 'a');
  assert.equal(cycleNextElementId([a, bLocked, c], ['a'], false), 'c');
  assert.equal(cycleNextElementId([a, bLocked, c], ['c'], false), 'a');
  assert.equal(cycleNextElementId([a, bLocked, c], ['a'], true), 'c');
});
