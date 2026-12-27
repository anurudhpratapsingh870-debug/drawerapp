import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSharpCanvasBacking,
  snapOffsetToDevicePixel,
} from '../canvas/canvasRenderer.ts';
import {
  computeMarqueeRect,
  computeWheelZoomViewport,
  isClickWithinThreshold,
  clampPanOffset,
} from '../canvas/canvasPointerMath.ts';

test('computeSharpCanvasBacking supersamples 1x/1.25x monitors to 2x while respecting 4096px GPU cap', () => {
  const win1x = computeSharpCanvasBacking(1000, 700, 1);
  assert.equal(win1x.dpr, 2);
  assert.equal(win1x.backingWidth, 2000);
  assert.equal(win1x.backingHeight, 1400);

  const win125 = computeSharpCanvasBacking(1200, 800, 1.25);
  assert.equal(win125.dpr, 2);

  const retina3x = computeSharpCanvasBacking(1000, 700, 3);
  assert.equal(retina3x.dpr, 3);

  const ultraWide = computeSharpCanvasBacking(3200, 1800, 2);
  assert.ok(ultraWide.backingWidth <= 4096);
  assert.ok(ultraWide.backingHeight <= 4096);

  assert.equal(snapOffsetToDevicePixel(10.33, 2), 10.5);
});

test('canvasPointerMath handles wheel zoom anchoring, marquee rects, click threshold, and pan clamping', () => {
  const next = computeWheelZoomViewport({ scrollX: 100, scrollY: 50, zoom: 1 }, { x: 300, y: 200 }, -120);
  assert.ok(next.zoom > 1);
  const worldBefore = { x: (300 - 100) / 1, y: (200 - 50) / 1 };
  const worldAfter = { x: (300 - next.scrollX) / next.zoom, y: (200 - next.scrollY) / next.zoom };
  assert.ok(Math.abs(worldBefore.x - worldAfter.x) < 1e-6);
  assert.ok(Math.abs(worldBefore.y - worldAfter.y) < 1e-6);

  assert.deepEqual(computeMarqueeRect({ x: 80, y: 60 }, { x: 20, y: 10 }), {
    x: 20,
    y: 10,
    width: 60,
    height: 50,
  });
  assert.equal(isClickWithinThreshold({ x: 10, y: 10 }, { x: 12, y: 12 }), true);
  assert.equal(isClickWithinThreshold({ x: 10, y: 10 }, { x: 30, y: 30 }), false);
  assert.equal(clampPanOffset(999999), 25000);
});
