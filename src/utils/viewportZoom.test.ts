import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_CANVAS_ZOOM,
  MAX_CANVAS_ZOOM,
  clampCanvasZoom,
  clampCanvasZoomSmooth,
  computeZoomAroundPoint,
  computeZoomAroundPointSmooth,
  computeAdaptiveGridStep,
  clampPopoverPosition,
} from './viewportZoom';
import { computeFitBoundsViewport } from './shortcuts';

test('clampCanvasZoom supports full 10% to 500% zoom bounds', () => {
  assert.equal(clampCanvasZoom(0.02), MIN_CANVAS_ZOOM);
  assert.equal(clampCanvasZoom(0.1), 0.1);
  assert.equal(clampCanvasZoom(1.456), 1.46);
  assert.equal(clampCanvasZoom(5.0), MAX_CANVAS_ZOOM);
  assert.equal(clampCanvasZoom(9.5), MAX_CANVAS_ZOOM);
  assert.equal(clampCanvasZoom(Number.NaN), 1);
});

test('computeZoomAroundPoint keeps anchor world coordinates pinned across zoom extremes', () => {
  const anchorX = 480;
  const anchorY = 300;
  const initialZoom = 1;
  const initialScrollX = 120;
  const initialScrollY = 60;

  const worldXBefore = (anchorX - initialScrollX) / initialZoom;
  const worldYBefore = (anchorY - initialScrollY) / initialZoom;

  const zoomedIn = computeZoomAroundPoint(
    initialZoom,
    initialScrollX,
    initialScrollY,
    4.0,
    anchorX,
    anchorY
  );
  assert.equal(zoomedIn.zoom, 4);
  const worldXAfter = (anchorX - zoomedIn.scrollX) / zoomedIn.zoom;
  const worldYAfter = (anchorY - zoomedIn.scrollY) / zoomedIn.zoom;

  assert.ok(Math.abs(worldXAfter - worldXBefore) < 0.5);
  assert.ok(Math.abs(worldYAfter - worldYBefore) < 0.5);
});

test('computeAdaptiveGridStep prevents moire crowding at low zoom and reveals sub-grid at macro zoom', () => {
  const wide = computeAdaptiveGridStep(24, 0.15);
  assert.ok(wide.minorStepPx >= 16);
  assert.equal(wide.subStepPx, null);

  const normal = computeAdaptiveGridStep(24, 1.0);
  assert.equal(normal.minorStepPx, 24);
  assert.equal(normal.majorStepPx, 120);
  assert.equal(normal.subStepPx, null);

  const macro = computeAdaptiveGridStep(24, 3.0);
  assert.equal(macro.minorStepPx, 72);
  assert.equal(macro.subStepPx, 36);
});

test('clampPopoverPosition keeps menus safely inside small mobile and zoomed viewports', () => {
  const mobileClamp = clampPopoverPosition(340, 620, 220, 320, 360, 740, 12);
  assert.equal(mobileClamp.left, 128);
  assert.equal(mobileClamp.top, 408);

  const negativeClamp = clampPopoverPosition(-40, -10, 200, 180, 1280, 800, 12);
  assert.equal(negativeClamp.left, 12);
  assert.equal(negativeClamp.top, 12);
});

test('computeFitBoundsViewport handles massive boards on narrow mobile screens cleanly', () => {
  const fitMobile = computeFitBoundsViewport(
    { minX: 0, minY: 0, maxX: 2800, maxY: 1400, width: 2800, height: 1400, centerX: 1400, centerY: 700 },
    360,
    740
  );
  assert.equal(fitMobile.zoom, 0.1);
  assert.equal(Math.round(fitMobile.scrollX + 1400 * fitMobile.zoom), 180);
});

test('clampCanvasZoomSmooth and computeZoomAroundPointSmooth keep sub-pixel precision for fluid zoom', () => {
  assert.equal(clampCanvasZoomSmooth(1.4567), 1.4567);
  const res = computeZoomAroundPointSmooth(1, 120, 60, 1.1325, 480, 300);
  assert.equal(res.zoom, 1.1325);
  const worldXBefore = (480 - 120) / 1;
  const worldXAfter = (480 - res.scrollX) / res.zoom;
  assert.ok(Math.abs(worldXAfter - worldXBefore) < 0.01);
});
