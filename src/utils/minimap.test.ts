import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  computeMinimapProjection,
  clientPointToMinimapWorld,
  isWorldPointInRect,
  centerScrollOnWorldPoint,
  samplePolylinePoints,
} from './minimap';

test('computeMinimapProjection dynamically frames distant infinite-canvas elements and camera', () => {
  const farNegative = createExcalidrawElement({
    id: 'far_neg',
    type: 'rectangle',
    x: -4200,
    y: -1800,
    width: 300,
    height: 200,
  });
  const farPositive = createExcalidrawElement({
    id: 'far_pos',
    type: 'ellipse',
    x: 6400,
    y: 3100,
    width: 400,
    height: 240,
  });

  const proj = computeMinimapProjection({
    elements: [farNegative, farPositive],
    scrollX: 200,
    scrollY: 120,
    zoom: 1,
    viewportWidth: 1440,
    viewportHeight: 900,
    boxWidth: 224,
    boxHeight: 136,
  });

  assert.equal(proj.elementCount, 2);
  assert.ok(proj.viewBoxMinX <= -4200, 'minimap viewBox covers negative extreme');
  assert.ok(
    proj.viewBoxMinX + proj.viewBoxWidth >= 6800,
    'minimap viewBox covers positive extreme'
  );
  assert.ok(proj.viewBoxMinY <= -1800, 'minimap viewBox covers negative Y');
  assert.ok(
    proj.viewBoxMinY + proj.viewBoxHeight >= 3340,
    'minimap viewBox covers positive Y'
  );
  assert.ok(proj.strokeUnit > 1, 'strokeUnit scales inversely for crisp screen thickness');
});

test('computeMinimapProjection handles empty canvas and ignores deleted elements', () => {
  const deleted = createExcalidrawElement({
    id: 'del_1',
    type: 'rectangle',
    x: 9999,
    y: 9999,
    width: 100,
    height: 100,
    isDeleted: true,
  });

  const proj = computeMinimapProjection({
    elements: [deleted],
    scrollX: 0,
    scrollY: 0,
    zoom: 1,
    viewportWidth: 1200,
    viewportHeight: 800,
    boxWidth: 224,
    boxHeight: 136,
  });

  assert.equal(proj.elementCount, 0);
  assert.equal(proj.contentBounds, null);
  assert.ok(proj.cameraRect.x === 0 && proj.cameraRect.width === 1200);
  assert.ok(proj.viewBoxWidth >= 1200 && proj.viewBoxHeight >= 800);
});

test('clientPointToMinimapWorld and centerScrollOnWorldPoint map coordinates accurately', () => {
  const proj = {
    viewBoxMinX: -500,
    viewBoxMinY: -300,
    viewBoxWidth: 2000,
    viewBoxHeight: 1200,
  };

  const centerWorld = clientPointToMinimapWorld(0.5, 0.5, proj);
  assert.equal(centerWorld.x, 500);
  assert.equal(centerWorld.y, 300);

  const clamped = clientPointToMinimapWorld(1.5, -0.4, proj);
  assert.equal(clamped.x, 1500);
  assert.equal(clamped.y, -300);

  const scroll = centerScrollOnWorldPoint(500, 300, 2, 1440, 900);
  assert.equal(scroll.scrollX, 720 - 1000);
  assert.equal(scroll.scrollY, 450 - 600);
});

test('isWorldPointInRect and samplePolylinePoints handle hit testing and decimation', () => {
  const rect = { x: 100, y: 200, width: 400, height: 300 };
  assert.equal(isWorldPointInRect({ x: 250, y: 350 }, rect), true);
  assert.equal(isWorldPointInRect({ x: 50, y: 350 }, rect), false);

  const dense = Array.from({ length: 120 }, (_, i) => ({ x: i * 5, y: Math.sin(i) * 40 }));
  const sampled = samplePolylinePoints(dense, 24);
  assert.equal(sampled.length, 24);
  assert.deepEqual(sampled[0], dense[0]);
  assert.deepEqual(sampled[sampled.length - 1], dense[dense.length - 1]);
});
