import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampZoom,
  computeZoomAtPoint,
  screenToWorldPoint,
  worldToScreenPoint,
  normalizeRectBounds,
  rectsIntersect,
  pointInRect,
  distanceToSegment,
  resolveCanvasSurfaceBg,
  CALM_STROKE_SWATCHES,
  STUDIO_CALM_ACCENTS,
} from '../../packages/canvas-engine/src/index.ts';

test('canvas-engine viewport transforms keep cursor world point stationary while zooming', () => {
  const initial = { scrollX: 120, scrollY: 80, zoom: 1 };
  const anchorScreen = { x: 420, y: 310 };
  const worldBefore = screenToWorldPoint(anchorScreen, initial);
  const next = computeZoomAtPoint(initial, anchorScreen, 2.2);
  const worldAfter = screenToWorldPoint(anchorScreen, next);
  assert.ok(Math.abs(worldBefore.x - worldAfter.x) < 1e-6);
  assert.ok(Math.abs(worldBefore.y - worldAfter.y) < 1e-6);
  const screenRoundTrip = worldToScreenPoint(worldAfter, next);
  assert.ok(Math.abs(screenRoundTrip.x - anchorScreen.x) < 1e-6);
  assert.equal(clampZoom(99), 4);
  assert.equal(clampZoom(0.01), 0.1);
});

test('canvas-engine geometry helpers handle negative-size drags and segment hits', () => {
  const norm = normalizeRectBounds({ x: 100, y: 100, width: -40, height: -30 });
  assert.deepEqual(norm, { x: 60, y: 70, width: 40, height: 30 });
  assert.equal(rectsIntersect(norm, { x: 80, y: 80, width: 50, height: 50 }), true);
  assert.equal(rectsIntersect(norm, { x: 200, y: 200, width: 10, height: 10 }), false);
  assert.equal(pointInRect(58, 72, norm, 4), true);
  assert.equal(pointInRect(40, 40, norm, 2), false);
  assert.ok(Math.abs(distanceToSegment(50, 10, 0, 0, 100, 0) - 10) < 1e-6);
});

test('canvas-engine resolves dark hexes cleanly when toggling back to light mode', () => {
  assert.equal(resolveCanvasSurfaceBg('sketch', 'light', '#111216'), '#fafbfc');
  assert.equal(resolveCanvasSurfaceBg('workshop', 'light', '#121319'), '#fcfbf9');
  assert.equal(resolveCanvasSurfaceBg('sketch', 'dark', '#fafbfc'), '#111216');
  assert.equal(resolveCanvasSurfaceBg('workshop', 'dark', '#fcfbf9'), '#121319');
  assert.equal(resolveCanvasSurfaceBg('schema', 'dark', '#fcfbf9'), '#0f1013');
  assert.equal(resolveCanvasSurfaceBg('sketch', 'light', '#f0f7f4'), '#f0f7f4');
  assert.ok(CALM_STROKE_SWATCHES.length >= 10);
  assert.equal(STUDIO_CALM_ACCENTS.workshop.light.toLowerCase().includes('ff5a1f'), false);
});
