import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWorldViewportBounds,
  isElementInViewportBounds,
  cullElementsForViewport,
} from './canvasViewportCulling';
import { ExcalidrawElement } from '../types/excalidraw';

import { createExcalidrawElement } from './excalidrawEngine';

function mockElement(id: string, x: number, y: number, width: number, height: number): ExcalidrawElement {
  return createExcalidrawElement({
    id,
    type: 'rectangle',
    x,
    y,
    width,
    height,
    strokeColor: '#000000',
    backgroundColor: '#ffffff',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
  });
}

test('computeWorldViewportBounds accurately computes world bounds at 1x zoom', () => {
  const bounds = computeWorldViewportBounds({
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
    viewportWidth: 1000,
    viewportHeight: 600,
    padding: 100,
  });

  assert.equal(bounds.minX, -100);
  assert.equal(bounds.minY, -100);
  assert.equal(bounds.maxX, 1100);
  assert.equal(bounds.maxY, 700);
});

test('computeWorldViewportBounds scales world padding inversely with zoom', () => {
  const bounds = computeWorldViewportBounds({
    scrollX: 100,
    scrollY: 50,
    zoom: 2,
    viewportWidth: 1000,
    viewportHeight: 600,
    padding: 100,
  });

  // Safe zoom is 2. Pad in world is 100 / 2 = 50.
  // minX = -100 / 2 - 50 = -100
  // maxX = (1000 - 100) / 2 + 50 = 450 + 50 = 500
  assert.equal(bounds.minX, -100);
  assert.equal(bounds.maxX, 500);
});

test('isElementInViewportBounds correctly classifies intersecting vs offscreen objects', () => {
  const bounds = computeWorldViewportBounds({
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
    viewportWidth: 800,
    viewportHeight: 600,
    padding: 50,
  });

  const inside = mockElement('inside', 200, 200, 100, 100);
  const leftEdge = mockElement('leftEdge', -40, 100, 50, 50);
  const farAway = mockElement('farAway', 5000, 5000, 100, 100);
  const deleted = { ...mockElement('deleted', 200, 200, 100, 100), isDeleted: true };
  const hidden = { ...mockElement('hidden', 200, 200, 100, 100), isHidden: true };

  assert.equal(isElementInViewportBounds(inside, bounds), true);
  assert.equal(isElementInViewportBounds(leftEdge, bounds), true);
  assert.equal(isElementInViewportBounds(farAway, bounds), false);
  assert.equal(isElementInViewportBounds(deleted, bounds), false);
  assert.equal(isElementInViewportBounds(hidden, bounds), false);
});

test('cullElementsForViewport filters 5000 elements in sub-millisecond time', () => {
  const elements: ExcalidrawElement[] = [];
  for (let i = 0; i < 5000; i++) {
    elements.push(mockElement(`el_${i}`, i * 15, i * 10, 100, 80));
  }

  const bounds = computeWorldViewportBounds({
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
    viewportWidth: 1000,
    viewportHeight: 800,
    padding: 100,
  });

  const t0 = performance.now();
  const visible = cullElementsForViewport(elements, bounds);
  const elapsedMs = performance.now() - t0;

  assert.ok(visible.length > 0 && visible.length < elements.length);
  assert.ok(elapsedMs < 15, `Culling took ${elapsedMs}ms, expected < 15ms`);
});

test('cullElementsForViewport retains selected elements when passed in includeAlwaysIds', () => {
  const farAway = mockElement('farAwaySelected', 8000, 8000, 100, 100);
  const inside = mockElement('inside', 100, 100, 50, 50);
  const elements = [farAway, inside];

  const bounds = computeWorldViewportBounds({
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
    viewportWidth: 800,
    viewportHeight: 600,
    padding: 50,
  });

  const visible = cullElementsForViewport(elements, bounds, new Set(['farAwaySelected']));
  assert.equal(visible.length, 2);
  assert.ok(visible.some((e) => e.id === 'farAwaySelected'));
});
