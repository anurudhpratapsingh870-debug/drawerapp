import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isLocationOccupied,
  computeSmartStaggerPlacement,
  offsetElementsToPreventStacking,
} from './widgetPlacementEngine';
import { ExcalidrawElement } from '../types/excalidraw';

import { createExcalidrawElement } from './excalidrawEngine';

function mockWidget(id: string, x: number, y: number, w = 120, h = 80): ExcalidrawElement {
  return createExcalidrawElement({
    id,
    type: 'rectangle',
    x,
    y,
    width: w,
    height: h,
    strokeColor: '#000000',
    backgroundColor: '#ffffff',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
  });
}

test('isLocationOccupied returns true when a point is close to an existing element center', () => {
  const el = mockWidget('w1', 100, 100, 100, 100); // Center is 150, 150
  assert.equal(isLocationOccupied({ x: 155, y: 152 }, [el], 40), true);
  assert.equal(isLocationOccupied({ x: 500, y: 500 }, [el], 40), false);
});

test('computeSmartStaggerPlacement preserves position on empty canvas', () => {
  const pos = computeSmartStaggerPlacement({ x: 400, y: 300 }, []);
  assert.deepEqual(pos, { x: 400, y: 300 });
});

test('computeSmartStaggerPlacement calculates non-colliding coordinate when occupied', () => {
  const existing = [mockWidget('w1', 350, 250, 100, 100)]; // center is 400, 300
  const staggered = computeSmartStaggerPlacement({ x: 400, y: 300 }, existing);

  assert.notDeepEqual(staggered, { x: 400, y: 300 });
  assert.equal(isLocationOccupied(staggered, existing, 40), false);
});

test('offsetElementsToPreventStacking offsets incoming widgets to avoid collision', () => {
  const existing = [mockWidget('w1', 350, 250, 100, 100)];
  const incoming = [mockWidget('incoming1', 350, 250, 100, 100)];

  const placed = offsetElementsToPreventStacking(incoming, existing);
  assert.equal(placed.length, 1);
  assert.notEqual(placed[0].x, 350);
  assert.notEqual(placed[0].y, 250);
  assert.equal(placed[0].version, 2);
});
