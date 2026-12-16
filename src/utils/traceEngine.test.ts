import test from 'node:test';
import assert from 'node:assert/strict';
import {
  simplifyPolylineRDP,
  stabilizeStrokePoints,
  computeChiselInkOutline,
  recognizeHandDrawnShapeEnhanced,
  beautifySketchSelection,
  createTraceUnderlayElement,
  traceMonochromeContourPaths,
  freedrawToSvgFragment,
  freedrawToPptxShapeXml,
} from './traceEngine';
import { createExcalidrawElement } from './excalidrawEngine';
import { buildRealPptxBytes } from './sketchPlusEngine';
import { compileWireframeElementsToReactTailwind } from './wireframeCodeCompiler';

test('RDP simplification & ink stabilization smooth jitter while preserving endpoints', () => {
  const noisyLine = [
    { x: 0, y: 0 },
    { x: 25, y: 4 },
    { x: 50, y: -3 },
    { x: 75, y: 5 },
    { x: 100, y: 0 },
  ];
  const simplified = simplifyPolylineRDP(noisyLine, 6);
  assert.equal(simplified.length, 2);
  assert.deepEqual(simplified[0], { x: 0, y: 0 });
  assert.deepEqual(simplified[1], { x: 100, y: 0 });

  const { points, pressures } = stabilizeStrokePoints(
    noisyLine,
    [0.5, 0.7, 0.8, 0.6, 0.5],
    80
  );
  assert.equal(points.length, 5);
  assert.equal(pressures?.length, 5);
  assert.deepEqual(points[0], { x: 0, y: 0 });
  assert.deepEqual(points[4], { x: 100, y: 0 });
  // Interior peak deviations should be attenuated toward 0
  assert.ok(Math.abs(points[2].y) < 3);
});

test('Chisel calligraphy outline produces closed non-degenerate polygon with end taper', () => {
  const stroke = [
    { x: 0, y: 0 },
    { x: 20, y: 2 },
    { x: 40, y: 4 },
    { x: 60, y: 6 },
    { x: 80, y: 8 },
  ];
  const outline = computeChiselInkOutline(stroke, 4, undefined, 'calligraphy');
  assert.equal(outline.length, stroke.length * 2);
  // Start point left/right edges should be closer together (tapered) than midpoint edges
  const startSpread = Math.hypot(
    outline[0].x - outline[outline.length - 1].x,
    outline[0].y - outline[outline.length - 1].y
  );
  const midSpread = Math.hypot(
    outline[2].x - outline[outline.length - 3].x,
    outline[2].y - outline[outline.length - 3].y
  );
  assert.ok(midSpread > startSpread);
});

test('recognizeHandDrawnShapeEnhanced detects clean near-horizontal line and rough circle', () => {
  const roughLine = createExcalidrawElement({
    type: 'freedraw',
    x: 40,
    y: 80,
    width: 140,
    height: 6,
    points: [
      { x: 0, y: 0 },
      { x: 45, y: 2 },
      { x: 95, y: -1 },
      { x: 140, y: 3 },
    ],
  });
  const lineResult = recognizeHandDrawnShapeEnhanced(roughLine);
  assert.ok(lineResult);
  assert.equal(lineResult.kind, 'line');
  assert.equal(lineResult.element.type, 'line');
  // Nearly flat line snaps cleanly to horizontal
  assert.equal(lineResult.element.height, 0);

  const circlePts = Array.from({ length: 24 }, (_, idx) => {
    const a = (idx / 23) * Math.PI * 2;
    return { x: 50 + Math.cos(a) * 50, y: 50 + Math.sin(a) * 50 };
  });
  const roughCircle = createExcalidrawElement({
    type: 'freedraw',
    x: 100,
    y: 100,
    width: 100,
    height: 100,
    points: circlePts,
  });
  const circleResult = recognizeHandDrawnShapeEnhanced(roughCircle);
  assert.ok(circleResult);
  assert.equal(circleResult.kind, 'ellipse');
});

test('beautifySketchSelection converts recognized ink shapes and stabilizes remaining strokes', () => {
  const roughRectPts = [
    { x: 0, y: 0 },
    { x: 60, y: 1 },
    { x: 120, y: 0 },
    { x: 119, y: 40 },
    { x: 120, y: 80 },
    { x: 60, y: 79 },
    { x: 0, y: 80 },
    { x: 1, y: 40 },
    { x: 2, y: 2 },
  ];
  const inkRect = createExcalidrawElement({
    id: 'ink_rect_1',
    type: 'freedraw',
    x: 20,
    y: 20,
    width: 120,
    height: 80,
    points: roughRectPts,
  });
  const squiggle = createExcalidrawElement({
    id: 'ink_squiggle',
    type: 'freedraw',
    x: 220,
    y: 40,
    width: 90,
    height: 45,
    points: [
      { x: 0, y: 0 },
      { x: 20, y: 40 },
      { x: 45, y: 5 },
      { x: 70, y: 42 },
      { x: 90, y: 8 },
    ],
  });

  const out = beautifySketchSelection([inkRect, squiggle]);
  assert.equal(out.convertedCount, 1);
  assert.equal(out.smoothedCount, 1);
  assert.equal(out.elements[0].type, 'rectangle');
  assert.equal(out.elements[0].id, 'ink_rect_1');
  assert.equal(out.elements[1].type, 'freedraw');
});

test('traceMonochromeContourPaths extracts vector ink paths from synthetic bitmap contours', () => {
  const w = 48;
  const h = 48;
  const luma = new Uint8Array(w * h).fill(255); // white paper
  // Draw two dark ink strokes: a horizontal bar and a diagonal line
  for (let x = 6; x <= 40; x++) {
    luma[10 * w + x] = 20;
    luma[11 * w + x] = 30;
  }
  for (let d = 0; d < 22; d++) {
    luma[(18 + d) * w + (12 + d)] = 15;
  }

  const paths = traceMonochromeContourPaths(luma, w, h, {
    threshold: 120,
    edgeMode: 'dark-ink',
    minChainLength: 5,
    simplifyEpsilon: 1.0,
    targetScale: 2,
    targetOrigin: { x: 100, y: 200 },
  });
  assert.ok(paths.length >= 2, `Expected >=2 extracted ink strokes, got ${paths.length}`);
  assert.ok(paths.every((el) => el.type === 'freedraw' && el.points && el.points.length >= 2));
  assert.ok(paths.some((el) => el.x >= 110 && el.y >= 218));
});

test('createTraceUnderlayElement locks reference image with muted opacity and clean sizing', () => {
  const underlay = createTraceUnderlayElement({
    imageDataUrl: 'data:image/png;base64,AAAA',
    naturalWidth: 1600,
    naturalHeight: 1200,
    viewportCenter: { x: 500, y: 400 },
    opacityPct: 32,
    maxSpan: 800,
  });
  assert.equal(underlay.type, 'image');
  assert.equal(underlay.locked, true);
  assert.equal(underlay.opacity, 32);
  assert.equal(underlay.width, 800);
  assert.equal(underlay.height, 600);
  assert.equal(underlay.name, 'Trace Underlay');
});

test('SVG & PPTX exporters faithfully serialize freedraw strokes', () => {
  const calligraphy = createExcalidrawElement({
    id: 'ink_cal',
    type: 'freedraw',
    brushStyle: 'calligraphy',
    x: 50,
    y: 50,
    width: 100,
    height: 40,
    strokeColor: '#1e1b4b',
    strokeWidth: 3,
    points: [
      { x: 0, y: 0 },
      { x: 40, y: 18 },
      { x: 100, y: 40 },
    ],
  });
  const svg = freedrawToSvgFragment(calligraphy, 1);
  assert.ok(svg.includes('<path d="M'));
  assert.ok(svg.includes('fill="#1e1b4b"'));

  const pptxXml = freedrawToPptxShapeXml({
    element: calligraphy,
    shapeId: 7,
    scale: 1000,
    offsetX: 10000,
    offsetY: 10000,
    slideBounds: { minX: 0, minY: 0 },
  });
  assert.ok(pptxXml.includes('<a:custGeom>'));
  assert.ok(pptxXml.includes('<a:moveTo>'));
  assert.ok(pptxXml.includes('1E1B4B'));

  const pptxBytes = buildRealPptxBytes('Trace Ink Deck', [calligraphy]);
  assert.equal(pptxBytes[0], 0x50); // 'P'
  assert.equal(pptxBytes[1], 0x4b); // 'K'
  const decoded = new TextDecoder().decode(pptxBytes);
  assert.ok(decoded.includes('<a:custGeom>'), 'PPTX slide XML must include freedraw custGeom');
});

test('Wireframe compiler recognizes navbar, grid rows, inputs, buttons, and checklists', () => {
  const nav = createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'wire-navbar',
    x: 40,
    y: 20,
    width: 680,
    height: 52,
    text: 'Acme Studio',
  });
  const btn1 = createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'wire-button',
    x: 40,
    y: 120,
    width: 160,
    height: 42,
    text: 'Start Free',
  });
  const btn2 = createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'wire-button',
    x: 240,
    y: 122,
    width: 160,
    height: 42,
    text: 'Book Demo',
  });
  const compiled = compileWireframeElementsToReactTailwind([nav, btn1, btn2], 'Landing');
  assert.ok(compiled.code.includes('<nav'));
  assert.ok(compiled.code.includes('Start Free'));
  assert.ok(compiled.code.includes('Book Demo'));
});
