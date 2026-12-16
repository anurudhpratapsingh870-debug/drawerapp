import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine.ts';
import {
  getSelectionBounds,
  hitTestSelectionHandle,
  applyResizeToElement,
  computeRotationAngle,
  getMarqueeSelectedIds,
  computeSmartSnapGuides,
  findNearestBindableShape,
  recomputeBoundArrows,
  alignSelectedElements,
  distributeSelectedElements,
  tidyElementsInGrid,
  adaptColorForTheme,
} from './excalidrawGeometry.ts';

test('getSelectionBounds and hitTestSelectionHandle detect corner resize and top rotation handles', () => {
  const rect = createExcalidrawElement({
    id: 'r1',
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 200,
    height: 100,
  });

  const bounds = getSelectionBounds([rect], ['r1']);
  assert.ok(bounds);
  assert.equal(bounds.centerX, 200);
  assert.equal(bounds.centerY, 150);

  // SE handle is at (306, 206)
  assert.equal(hitTestSelectionHandle(bounds, { x: 306, y: 206 }, 1), 'se');
  // Rotate handle is at (200, 100 - 6 - 26 = 68)
  assert.equal(hitTestSelectionHandle(bounds, { x: 200, y: 68 }, 1), 'rotate');
  // Center is not a handle
  assert.equal(hitTestSelectionHandle(bounds, { x: 200, y: 150 }, 1), null);
});

test('applyResizeToElement enforces minimum size and optional aspect ratio lock', () => {
  const rect = createExcalidrawElement({
    id: 'r2',
    type: 'rectangle',
    x: 50,
    y: 50,
    width: 200,
    height: 100,
  });

  const resized = applyResizeToElement(rect, 'se', 100, 10, true);
  assert.equal(resized.width, 300);
  assert.equal(resized.height, 150); // 2:1 aspect ratio preserved

  const shrunk = applyResizeToElement(rect, 'nw', 500, 500, false);
  assert.ok(shrunk.width >= 24);
  assert.ok(shrunk.height >= 24);
});

test('computeRotationAngle snaps to 15 degree increments when Shift is held', () => {
  const center = { x: 100, y: 100 };
  // Directly right of center => 90 degrees (PI/2)
  const angle = computeRotationAngle(center, { x: 200, y: 102 }, true);
  assert.ok(Math.abs(angle - Math.PI / 2) < 0.001);
});

test('getMarqueeSelectedIds selects intersecting unlocked elements only', () => {
  const e1 = createExcalidrawElement({ id: 'a', type: 'rectangle', x: 10, y: 10, width: 50, height: 50 });
  const e2 = createExcalidrawElement({ id: 'b', type: 'rectangle', x: 300, y: 300, width: 50, height: 50 });
  const e3 = createExcalidrawElement({ id: 'c', type: 'rectangle', x: 20, y: 20, width: 50, height: 50, locked: true });

  const ids = getMarqueeSelectedIds([e1, e2, e3], { x: 0, y: 0 }, { x: 100, y: 100 });
  assert.deepEqual(ids, ['a']);
});

test('computeSmartSnapGuides returns alignment delta and guide lines within threshold', () => {
  const anchor = createExcalidrawElement({ id: 'anchor', type: 'rectangle', x: 200, y: 100, width: 100, height: 80 });
  const movingBounds = {
    minX: 204,
    minY: 250,
    maxX: 304,
    maxY: 330,
    width: 100,
    height: 80,
    centerX: 254,
    centerY: 290,
  };

  const snap = computeSmartSnapGuides(movingBounds, [anchor], 6);
  assert.equal(snap.snapDx, -4);
  assert.equal(snap.guides.length, 1);
  assert.equal(snap.guides[0].orientation, 'vertical');
  assert.equal(snap.guides[0].position, 200);
});

test('findNearestBindableShape and recomputeBoundArrows keep arrows attached when shapes move', () => {
  const boxA = createExcalidrawElement({ id: 'boxA', type: 'rectangle', x: 100, y: 100, width: 100, height: 60 });
  const boxB = createExcalidrawElement({ id: 'boxB', type: 'rectangle', x: 350, y: 100, width: 100, height: 60 });
  const arrow = createExcalidrawElement({
    id: 'arr1',
    type: 'arrow',
    x: 206,
    y: 130,
    width: 138,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 138, y: 0 },
    ],
    startBinding: { elementId: 'boxA', focus: 0, gap: 6 },
    endBinding: { elementId: 'boxB', focus: 0, gap: 6 },
  });

  const found = findNearestBindableShape({ x: 345, y: 125 }, [boxA, boxB, arrow]);
  assert.equal(found?.id, 'boxB');

  // Move boxB down by 100px
  const movedBoxB = { ...boxB, y: 200 };
  const updated = recomputeBoundArrows([boxA, movedBoxB, arrow], new Set(['boxB']));
  const updatedArrow = updated.find((e) => e.id === 'arr1')!;
  const endY = updatedArrow.y + (updatedArrow.points?.[1]?.y ?? 0);
  assert.ok(endY > 180, 'Bound arrow endpoint should follow moved target shape');
});

test('alignSelectedElements aligns shapes and adapts dark mode ink colors', () => {
  const a = createExcalidrawElement({ id: 'a', type: 'rectangle', x: 100, y: 100, width: 80, height: 50 });
  const b = createExcalidrawElement({ id: 'b', type: 'rectangle', x: 240, y: 200, width: 80, height: 50 });
  const aligned = alignSelectedElements([a, b], ['a', 'b'], 'left');
  assert.equal(aligned[0].x, 100);
  assert.equal(aligned[1].x, 100);

  assert.equal(adaptColorForTheme('#1e1e1e', 'dark'), '#f1f3f5');
  assert.equal(adaptColorForTheme('#1e1e1e', 'light'), '#1e1e1e');
});

test('distributeSelectedElements spaces 3 shapes evenly and tidyElementsInGrid builds clean grid', () => {
  const a = createExcalidrawElement({ id: 'a', type: 'rectangle', x: 0, y: 0, width: 60, height: 40 });
  const b = createExcalidrawElement({ id: 'b', type: 'rectangle', x: 70, y: 12, width: 60, height: 40 });
  const c = createExcalidrawElement({ id: 'c', type: 'rectangle', x: 240, y: 6, width: 60, height: 40 });

  const dist = distributeSelectedElements([a, b, c], ['a', 'b', 'c'], 'horizontal');
  assert.equal(dist[0].x, 0);
  assert.equal(dist[1].x, 120);
  assert.equal(dist[2].x, 240);

  const tidy = tidyElementsInGrid([a, b, c], ['a', 'b', 'c'], 20);
  assert.equal(tidy[0].x, 0);
  assert.equal(tidy[1].x, 80);
  assert.equal(tidy[2].y, 60);

  assert.equal(adaptColorForTheme('#dbe7ff', 'dark'), '#192a4d');
  assert.equal(adaptColorForTheme('#eaece8', 'dark'), '#222630');
  assert.equal(adaptColorForTheme('#168052', 'dark'), '#45cf8e');
});

test('recomputeBoundArrows preserves explicit port anchors, intermediate waypoints, and curved bends', () => {
  const boxA = createExcalidrawElement({ id: 'pA', type: 'rectangle', x: 100, y: 100, width: 100, height: 60 });
  const boxB = createExcalidrawElement({ id: 'pB', type: 'rectangle', x: 300, y: 100, width: 100, height: 60 });
  const curvedPortArrow = createExcalidrawElement({
    id: 'arrCurve',
    type: 'arrow',
    x: 150,
    y: 94,
    width: 200,
    height: 0,
    arrowRouting: 'curved',
    controlPoint: { x: 100, y: -60 },
    points: [
      { x: 0, y: 0 },
      { x: 100, y: -40 },
      { x: 200, y: 0 },
    ],
    startBinding: { elementId: 'pA', focus: 0, gap: 6, port: 'top' },
    endBinding: { elementId: 'pB', focus: 0, gap: 6, port: 'top' },
  });

  // Shift boxB 60px right and 40px down
  const movedB = { ...boxB, x: 360, y: 140 };
  const updated = recomputeBoundArrows([boxA, movedB, curvedPortArrow], new Set(['pB']));
  const arr = updated.find((e) => e.id === 'arrCurve')!;

  // Start stays pinned to top center of boxA
  assert.equal(arr.x, 150);
  assert.equal(arr.y, 94);
  // End tracks top center of moved boxB (x=410, y=134)
  const endWorldX = arr.x + arr.points![arr.points!.length - 1].x;
  const endWorldY = arr.y + arr.points![arr.points!.length - 1].y;
  assert.equal(endWorldX, 410);
  assert.equal(endWorldY, 134);
  // Intermediate waypoint is preserved rather than collapsed to 2 points
  assert.equal(arr.points!.length, 3);
  assert.equal(arr.points![1].x, 130);
  // Control point stays shifted evenly with chord midpoint rather than left behind
  assert.ok(arr.controlPoint);
  assert.equal(arr.controlPoint!.x, 130);
  assert.equal(arr.controlPoint!.y, -40);
});

import {
  rotatePoint,
  applyResizeToSelectionGroup,
  getRotatedResizeCursor,
  hitTestConnectorEndpoint,
  wrapTextLinesToWidth,
  computeWrappedTextHeight,
} from './excalidrawGeometry.ts';

test('applyResizeToElement keeps opposite corner pinned in world space when rotated 45deg', () => {
  const angle = Math.PI / 4; // 45 degrees
  const rect = createExcalidrawElement({
    id: 'rot1',
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 200,
    height: 100,
    angle,
  });

  const nwBefore = rotatePoint({ x: 100, y: 100 }, { x: 200, y: 150 }, angle);

  // Drag SE corner along rotated local +X by 60px in world space
  const dxWorld = 60 * Math.cos(angle);
  const dyWorld = 60 * Math.sin(angle);
  const resized = applyResizeToElement(rect, 'se', dxWorld, dyWorld);

  assert.ok(Math.abs(resized.width - 260) < 0.01);
  assert.ok(Math.abs(resized.height - 100) < 0.01);

  const newCenter = { x: resized.x + resized.width / 2, y: resized.y + resized.height / 2 };
  const nwAfter = rotatePoint({ x: resized.x, y: resized.y }, newCenter, angle);
  assert.ok(Math.abs(nwAfter.x - nwBefore.x) < 0.01, 'NW world X should stay pinned');
  assert.ok(Math.abs(nwAfter.y - nwBefore.y) < 0.01, 'NW world Y should stay pinned');
});

test('applyResizeToElement aspect lock uses dominant axis even on pure vertical corner drags', () => {
  const img = createExcalidrawElement({
    id: 'img1',
    type: 'image',
    x: 100,
    y: 100,
    width: 200,
    height: 100,
  });

  // Drag SE purely vertically (+100px dy, 0 dx) -> height doubles to 200, width should double to 400
  const resized = applyResizeToElement(img, 'se', 0, 100, true);
  assert.equal(resized.height, 200);
  assert.equal(resized.width, 400);
});

test('applyResizeToElement scales horizontal arrow cleanly without 24px cross-axis distortion', () => {
  const arrow = createExcalidrawElement({
    id: 'arrHoriz',
    type: 'arrow',
    x: 100,
    y: 150,
    width: 160,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 160, y: 0 },
    ],
  });

  const resized = applyResizeToElement(arrow, 'e', 50, 0);
  assert.equal(resized.x, 100);
  assert.equal(resized.y, 150);
  assert.equal(resized.width, 210);
  assert.equal(resized.height, 0);
  assert.deepEqual(resized.points, [
    { x: 0, y: 0 },
    { x: 210, y: 0 },
  ]);

  assert.equal(hitTestConnectorEndpoint(resized, { x: 100, y: 150 }, 1), 'start');
  assert.equal(hitTestConnectorEndpoint(resized, { x: 310, y: 150 }, 1), 'end');
});

test('applyResizeToSelectionGroup scales multiple elements proportionally from group anchor', () => {
  const a = createExcalidrawElement({ id: 'g1', type: 'rectangle', x: 100, y: 100, width: 100, height: 50 });
  const b = createExcalidrawElement({ id: 'g2', type: 'rectangle', x: 250, y: 150, width: 50, height: 50 });
  const bounds = getSelectionBounds([a, b], ['g1', 'g2'])!;
  // Combined bounds: x=[100..300] (W=200), y=[100..200] (H=100)
  const initialMap = new Map([
    [a.id, a],
    [b.id, b],
  ]);

  // Drag SE by (+200, +100) -> doubles group to W=400, H=200 anchored at (100, 100)
  const scaled = applyResizeToSelectionGroup([a, b], initialMap, bounds, 'se', 200, 100);
  assert.equal(scaled[0].x, 100);
  assert.equal(scaled[0].y, 100);
  assert.equal(scaled[0].width, 200);
  assert.equal(scaled[0].height, 100);

  assert.equal(scaled[1].x, 400);
  assert.equal(scaled[1].y, 200);
  assert.equal(scaled[1].width, 100);
  assert.equal(scaled[1].height, 100);
});

test('text corner drag scales fontSize cleanly while horizontal drag reflows wrapped height', () => {
  const txt = createExcalidrawElement({
    id: 't1',
    type: 'text',
    x: 100,
    y: 100,
    width: 200,
    height: 44,
    fontSize: 20,
    text: 'Architectural drafting specification note that wraps cleanly across lines',
  });

  const scaledCorner = applyResizeToElement(txt, 'se', 100, 20, { scaleFontSize: true });
  assert.equal(scaledCorner.width, 300);
  assert.equal(scaledCorner.fontSize, 30);

  const reflowSide = applyResizeToElement(txt, 'e', -100, 0, {
    measureTextHeight: (w, fs) => computeWrappedTextHeight(txt.text || '', w, fs),
  });
  assert.equal(reflowSide.width, 100);
  assert.equal(reflowSide.fontSize, 20);
  assert.ok(reflowSide.height > txt.height, 'Narrower text box should grow vertically to fit wrapped lines');

  const lines = wrapTextLinesToWidth(txt.text || '', 84, 20);
  assert.ok(lines.length >= 4);
});

test('getRotatedResizeCursor rotates handle cursors accurately at 45 and 90 degrees', () => {
  assert.equal(getRotatedResizeCursor('n', 0), 'ns-resize');
  assert.equal(getRotatedResizeCursor('nw', 0), 'nwse-resize');
  assert.equal(getRotatedResizeCursor('n', Math.PI / 2), 'ew-resize');
  assert.equal(getRotatedResizeCursor('n', Math.PI / 4), 'nesw-resize');
  assert.equal(getRotatedResizeCursor('se', Math.PI / 4), 'ns-resize');
  assert.equal(getRotatedResizeCursor('rotate', Math.PI / 4), 'grab');
});

test('adaptColorForTheme preserves light surface fills like #f9fafb while darkening stroke inks in Light Mode', () => {
  assert.equal(adaptColorForTheme('#f9fafb', 'light', 'fill'), '#f9fafb');
  assert.equal(adaptColorForTheme('#f4f6fb', 'light', 'stroke'), '#0b0f19');
});


