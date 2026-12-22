import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLEND_MODE_OPTIONS,
  LUT_COLOR_PRESETS,
  bezierPathToSvgD,
  buildVariableStrokePolygon,
  compileLayerFilterString,
  computeBooleanPath,
  convertAnchorNodeType,
  elementToVectorPathData,
  exportElementsToCssKeyframes,
  exportElementsToLottieJson,
  getCanvasCompositeOp,
  offsetVectorNodes,
  performPathfinderBooleanOnElements,
  sampleMotionTransformAtTime,
  sampleVectorPathPoints,
  simplifyVectorNodes,
} from './creativeVectorEngine';
import { createExcalidrawElement } from './excalidrawEngine';

test('creativeVectorEngine exposes all 16 compositing blend modes', () => {
  assert.equal(BLEND_MODE_OPTIONS.length, 16);
  assert.equal(getCanvasCompositeOp('multiply'), 'multiply');
  assert.equal(getCanvasCompositeOp('normal'), 'source-over');
  assert.equal(getCanvasCompositeOp(undefined), 'source-over');
});

test('LUT and adjustment filter compiler outputs clean CSS filter expressions', () => {
  assert.equal(compileLayerFilterString(undefined), 'none');
  const noir = LUT_COLOR_PRESETS.find((l) => l.id === 'noir')!;
  const str = compileLayerFilterString({ ...noir.patch, blurPx: 4 });
  assert.ok(str.includes('blur(4.0px)'));
  assert.ok(str.includes('grayscale(100%)'));
  assert.ok(str.includes('contrast(132%)'));
});

test('Bezier path extraction, SVG serialization, handle conversion, and sampling work accurately', () => {
  const rect = createExcalidrawElement({
    type: 'rectangle',
    x: 10,
    y: 20,
    width: 100,
    height: 80,
  });
  const pathData = elementToVectorPathData(rect);
  assert.equal(pathData.nodes.length, 4);
  assert.equal(pathData.closed, true);

  const smoothed = convertAnchorNodeType(pathData.nodes, pathData.nodes[0].id, 'mirrored');
  assert.ok(smoothed[0].handleOut);
  assert.ok(smoothed[0].handleIn);

  const svgD = bezierPathToSvgD({ ...pathData, nodes: smoothed }, { x: 10, y: 20, width: 100, height: 80 });
  assert.ok(svgD.startsWith('M 10 20'));
  assert.ok(svgD.includes('C '));
  assert.ok(svgD.endsWith('Z'));

  const pts = sampleVectorPathPoints({ ...pathData, nodes: smoothed }, { x: 0, y: 0, width: 100, height: 100 }, 8);
  assert.ok(pts.length > 4);

  const simplified = simplifyVectorNodes(
    [
      { id: '1', x: 0, y: 0, nodeType: 'corner' },
      { id: '2', x: 0.01, y: 0.01, nodeType: 'corner' },
      { id: '3', x: 0.5, y: 0.5, nodeType: 'corner' },
      { id: '4', x: 1, y: 1, nodeType: 'corner' },
    ],
    0.05
  );
  assert.equal(simplified.length, 3);

  const expanded = offsetVectorNodes(pathData.nodes, 0.1);
  assert.ok(expanded[0].x < pathData.nodes[0].x);
});

test('Pathfinder boolean operations (Union, Subtract, Intersect, Exclude) produce valid vector paths', () => {
  const a = createExcalidrawElement({ type: 'rectangle', x: 0, y: 0, width: 100, height: 100 });
  const b = createExcalidrawElement({ type: 'rectangle', x: 50, y: 0, width: 100, height: 100 });

  const polyA = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
  const polyB = [
    { x: 50, y: 0 },
    { x: 150, y: 0 },
    { x: 150, y: 100 },
    { x: 50, y: 100 },
  ];

  const inter = computeBooleanPath(polyA, polyB, 'intersect');
  assert.ok(inter.length >= 4);
  const xs = inter.map((p) => p.x);
  assert.ok(Math.min(...xs) >= 49.9 && Math.max(...xs) <= 100.1);

  for (const op of ['union', 'subtract', 'intersect', 'exclude'] as const) {
    const out = performPathfinderBooleanOnElements(a, b, op);
    assert.ok(out.vectorPath);
    assert.equal(out.vectorPath?.booleanOp, op);
    assert.ok(out.vectorPath!.nodes.length >= 3);
  }
});

test('Variable width stroke generator & Motion timeline interpolator + Lottie/CSS export work reliably', () => {
  const strokePoly = buildVariableStrokePolygon(
    [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 100, y: 0 },
    ],
    10,
    'taper-both'
  );
  assert.equal(strokePoly.length, 6);

  const riseMid = sampleMotionTransformAtTime(
    { preset: 'rise', durationMs: 1000, delayMs: 0, easing: 'linear' },
    500
  );
  assert.ok(riseMid.offsetY > 10 && riseMid.offsetY < 20);
  assert.equal(riseMid.opacityPct, 50);

  const customKf = sampleMotionTransformAtTime(
    {
      preset: 'none',
      durationMs: 1000,
      delayMs: 0,
      easing: 'linear',
      keyframes: [
        { id: 'k1', timeMs: 0, xOffset: 0, opacity: 0, scale: 1 },
        { id: 'k2', timeMs: 1000, xOffset: 100, opacity: 100, scale: 2 },
      ],
    },
    500
  );
  assert.equal(Math.round(customKf.offsetX), 50);
  assert.equal(Math.round(customKf.opacityPct), 50);
  assert.equal(customKf.scale, 1.5);

  const animatedEl = createExcalidrawElement({
    type: 'rectangle',
    x: 20,
    y: 20,
    width: 120,
    height: 60,
    motionTrack: { preset: 'pop', durationMs: 650, delayMs: 0, easing: 'cubic-spring' },
  });
  const lottie = JSON.parse(exportElementsToLottieJson([animatedEl], 'Hero'));
  assert.equal(lottie.layers.length, 1);
  assert.equal(lottie.nm, 'Hero');

  const css = exportElementsToCssKeyframes([animatedEl]);
  assert.ok(css.includes('@keyframes calque-pop-1'));
});
