import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SKETCH_STROKE_WIDTHS,
  SKETCH_FONT_SIZE_PRESETS,
  SKETCH_FONT_FAMILIES,
  SKETCH_TOOL_DEFAULTS,
  computeExcalidrawCornerRadius,
  buildAdaptiveRoundedRectPath,
  buildRoundedElbowPath,
} from './sketchDefaults';
import { getEffectiveFontSize, resolveFontStack } from './richTextEngine';
import { hitTestElement } from './excalidrawEngine';
import { isValidSceneRecord, sanitizeWorkspacePayload } from './workspaceStoreLogic';
import type { ExcalidrawElement } from '../types/excalidraw';

function makeBaseElement(overrides: Partial<ExcalidrawElement> = {}): ExcalidrawElement {
  return {
    id: 'el_test',
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 120,
    height: 80,
    angle: 0,
    strokeColor: '#1e1e1e',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    roundness: true,
    seed: 1,
    version: 1,
    isDeleted: false,
    ...overrides,
  };
}

test('Sketch canonical defaults match Excalidraw stroke widths, font presets, and font families', () => {
  assert.deepEqual([...SKETCH_STROKE_WIDTHS], [1, 2, 4]);
  assert.deepEqual(
    SKETCH_FONT_SIZE_PRESETS.map((p) => [p.id, p.size]),
    [
      ['S', 16],
      ['M', 20],
      ['L', 28],
      ['XL', 36],
    ]
  );
  assert.deepEqual(
    SKETCH_FONT_FAMILIES.map((f) => [f.id, f.label]),
    [
      [7, 'Studio Sans'],
      [4, 'Editorial'],
      [1, 'Drafting Hand'],
      [3, 'JetBrains Mono'],
    ]
  );
  assert.equal(SKETCH_TOOL_DEFAULTS.strokeWidth, 1.5);
  assert.equal(SKETCH_TOOL_DEFAULTS.fontFamily, 7);
  assert.equal(SKETCH_TOOL_DEFAULTS.fontSize, 16);
  assert.equal(SKETCH_TOOL_DEFAULTS.roughness, 0);
  assert.equal(SKETCH_TOOL_DEFAULTS.backgroundColor, '#FFFFFF');
  assert.equal(SKETCH_TOOL_DEFAULTS.fillStyle, 'solid');
  assert.equal(SKETCH_TOOL_DEFAULTS.roundness, true);
});

test('Self-hosted Excalidraw font stacks resolve without 1.12x inflation on Excalifont', () => {
  assert.ok(resolveFontStack(1).startsWith('"Excalifont"'));
  assert.ok(resolveFontStack(2).startsWith('"Nunito"'));
  assert.ok(resolveFontStack(3).startsWith('"Cascadia"'));
  assert.ok(resolveFontStack(4).startsWith('"Newsreader"'));

  const eff1 = getEffectiveFontSize({
    type: 'text',
    fontSize: 20,
    fontFamily: 1,
    width: 100,
    height: 30,
  });
  assert.equal(eff1, 20);

  const eff5 = getEffectiveFontSize({
    type: 'text',
    fontSize: 28,
    fontFamily: 5,
    width: 100,
    height: 36,
  });
  assert.equal(eff5, 28);
});

test('Adaptive Excalidraw corner radius and rounded RoughJS paths clamp safely', () => {
  assert.equal(computeExcalidrawCornerRadius(160, 100, undefined, true), 25);
  assert.equal(computeExcalidrawCornerRadius(400, 300, undefined, true), 32);
  assert.equal(computeExcalidrawCornerRadius(160, 100, undefined, false), 0);
  assert.equal(computeExcalidrawCornerRadius(40, 20, 24, true), 10);

  const sharpPath = buildAdaptiveRoundedRectPath(10, 20, 100, 60, 0);
  assert.ok(sharpPath.includes('M 10 20 L 110 20'));
  assert.equal(sharpPath.includes('Q '), false);

  const roundedPath = buildAdaptiveRoundedRectPath(10, 20, 100, 60, 12);
  assert.ok(roundedPath.startsWith('M 22 20'));
  assert.ok(roundedPath.includes('Q 110 20, 110 32'));

  const elbowPath = buildRoundedElbowPath(
    [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ],
    16
  );
  assert.ok(elbowPath.includes('Q 100 0, 100 16'));
});

test('hitTestElement detects curved arrows, elbow arrows, multi-point polylines, and connector labels', () => {
  const curvedArrow = makeBaseElement({
    id: 'curved_1',
    type: 'arrow',
    x: 0,
    y: 0,
    width: 200,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
    ],
    arrowRouting: 'curved',
    controlPoint: { x: 100, y: 120 },
  });
  // Midpoint on quadratic Bezier with control y=120 sits at (100, 60), well away from straight y=0 chord
  assert.equal(hitTestElement(curvedArrow, { x: 100, y: 60 }, 4), true);
  assert.equal(hitTestElement(curvedArrow, { x: 100, y: 0 }, 4), false);

  const elbowArrow = makeBaseElement({
    id: 'elbow_1',
    type: 'arrow',
    x: 0,
    y: 0,
    width: 200,
    height: 120,
    points: [
      { x: 0, y: 0 },
      { x: 200, y: 120 },
    ],
    arrowRouting: 'elbow',
    text: 'HTTP/2',
  });
  // Label midpoint should hit cleanly
  assert.equal(hitTestElement(elbowArrow, { x: 100, y: 60 }, 4), true);

  const polyline = makeBaseElement({
    id: 'poly_1',
    type: 'line',
    x: 10,
    y: 10,
    width: 200,
    height: 100,
    points: [
      { x: 0, y: 0 },
      { x: 150, y: 0 },
      { x: 200, y: 100 },
    ],
  });
  assert.equal(hitTestElement(polyline, { x: 160, y: 10 }, 4), true);
  assert.equal(hitTestElement(polyline, { x: 185, y: 60 }, 4), true);
});

test('Workspace payload & single-scene validation guard disk persistence routes', () => {
  assert.equal(isValidSceneRecord({ id: 'scene_1', title: 'Sketch', elements: [] }), true);
  assert.equal(isValidSceneRecord({ id: '', title: 'Sketch', elements: [] }), false);

  const res = sanitizeWorkspacePayload({
    scenes: [{ id: 's1', title: 'Valid', elements: [] }, { invalid: true }],
    folders: [{ id: 'f1', name: 'Drafts' }],
    libraries: [],
    folderContexts: { f1: 'Sketch notes' },
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.payload.scenes.length, 1);
    assert.equal(res.payload.folders.length, 1);
  }
});
