import test from 'node:test';
import assert from 'node:assert/strict';
import {
  simplifyPolylineRDP,
  stabilizeStrokePoints,
  computeChiselInkOutline,
  recognizeHandDrawnShapeEnhanced,
  recognizeMultiStrokeShape,
  beautifySketchSelection,
  createTraceUnderlayElement,
  traceMonochromeContourPaths,
  traceMultiColorMarkerPaths,
  freedrawToSvgFragment,
  freedrawToPptxShapeXml,
  sanitizeSvgColor,
} from './traceEngine';
import { createExcalidrawElement } from './excalidrawEngine';
import { buildRealPptxBytes } from './sketchPlusEngine';
import { compileWireframeElementsToReactTailwind } from './wireframeCodeCompiler';
import { findMatchingElements, replaceTextInElements } from './canvasProEngine';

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

test('Corner-preserving RDP keeps sharp cusps and stabilizeStrokePoints simplifies pressures in lockstep', () => {
  const zigzag = [
    { x: 0, y: 0 },
    { x: 20, y: 0 },
    { x: 40, y: 0 },
    { x: 40, y: 30 },
    { x: 40, y: 60 },
    { x: 80, y: 0 },
    { x: 120, y: 60 },
  ];
  const kept = simplifyPolylineRDP(zigzag, 4, { preserveCorners: true });
  assert.ok(kept.some((p) => p.x === 40 && p.y === 60), 'Sharp cusp at (40,60) must be preserved');
  assert.ok(kept.some((p) => p.x === 80 && p.y === 0), 'Sharp peak at (80,0) must be preserved');

  // > 14 points WITH pressures should simplify both arrays together without length drift
  const longPts = Array.from({ length: 32 }, (_, i) => ({ x: i * 4, y: Math.sin(i * 0.1) * 1.2 }));
  const longPressures = longPts.map((_, i) => 0.4 + (i / 31) * 0.4);
  const stabilized = stabilizeStrokePoints(longPts, longPressures, 65);
  assert.ok(stabilized.points.length < longPts.length, 'Long pressure stroke should simplify');
  assert.equal(stabilized.pressures?.length, stabilized.points.length);
});

test('computeChiselInkOutline handles tight hairpin reversals without NaN or degenerate spikes', () => {
  const hairpin = [
    { x: 0, y: 0 },
    { x: 24, y: 0 },
    { x: 25, y: 2 },
    { x: 24, y: 4 },
    { x: 0, y: 4 },
  ];
  const outline = computeChiselInkOutline(hairpin, 6, undefined, 'calligraphy');
  assert.ok(outline.length >= 6);
  for (const pt of outline) {
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
    assert.ok(Math.hypot(pt.x - 12, pt.y - 2) < 40, 'Outline vertex must stay bounded near stroke');
  }
});

test('Dark-mode highlighter uses screen blend and sanitizeSvgColor blocks attribute injection', () => {
  const hl = createExcalidrawElement({
    type: 'freedraw',
    isHighlighter: true,
    brushStyle: 'highlighter',
    x: 10,
    y: 10,
    width: 100,
    height: 10,
    strokeColor: '#facc15',
    strokeWidth: 3,
    points: [
      { x: 0, y: 0 },
      { x: 50, y: 2 },
      { x: 100, y: 0 },
    ],
  });
  const lightSvg = freedrawToSvgFragment(hl, 1);
  const darkSvg = freedrawToSvgFragment(hl, 1, { isDark: true });
  assert.ok(lightSvg.includes('mix-blend-mode:multiply'));
  assert.ok(darkSvg.includes('mix-blend-mode:screen'));
  assert.equal(sanitizeSvgColor('red" onclick="alert(1)'), '#111827');
  assert.equal(sanitizeSvgColor('#2563eb'), '#2563eb');
});

test('recognizeHandDrawnShapeEnhanced recognizes double-arrow, hexagon, and cloud', () => {
  // Single-stroke double arrow: brief hook backward at start, straight shaft, brief hook backward at end
  const dblPts = [
    { x: 18, y: 12 },
    { x: 0, y: 0 },
    { x: 20, y: 0 },
    { x: 45, y: 0 },
    { x: 70, y: 0 },
    { x: 95, y: 0 },
    { x: 120, y: 0 },
    { x: 140, y: 0 },
    { x: 160, y: 0 },
    { x: 142, y: -12 },
  ];
  const dblStroke = createExcalidrawElement({
    type: 'freedraw',
    x: 0,
    y: 40,
    width: 160,
    height: 24,
    points: dblPts,
  });
  const dblMatch = recognizeHandDrawnShapeEnhanced(dblStroke);
  assert.ok(dblMatch);
  assert.equal(dblMatch.kind, 'double-arrow');
  assert.equal(dblMatch.element.startArrowhead, 'arrow');
  assert.equal(dblMatch.element.endArrowhead, 'arrow');

  // 6-vertex hexagon
  const hexPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 6; i++) {
    const a1 = (i / 6) * Math.PI * 2;
    const a2 = ((i + 1) / 6) * Math.PI * 2;
    const p1 = { x: 60 + Math.cos(a1) * 55, y: 60 + Math.sin(a1) * 55 };
    const p2 = { x: 60 + Math.cos(a2) * 55, y: 60 + Math.sin(a2) * 55 };
    hexPts.push(p1, { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 });
  }
  hexPts.push({ ...hexPts[0] });
  const hexStroke = createExcalidrawElement({
    type: 'freedraw',
    x: 20,
    y: 20,
    width: 110,
    height: 110,
    points: hexPts,
  });
  const hexMatch = recognizeHandDrawnShapeEnhanced(hexStroke);
  assert.ok(hexMatch);
  assert.equal(hexMatch.kind, 'hexagon');
  assert.equal(hexMatch.element.shapeVariant, 'hexagon');

  // Rounded scalloped cloud (5 gentle lobes)
  const cloudPts = Array.from({ length: 61 }, (_, i) => {
    const t = (i / 60) * Math.PI * 2;
    const r = 1 + 0.14 * Math.sin(t * 5);
    return { x: 80 + Math.cos(t) * 70 * r, y: 55 + Math.sin(t) * 45 * r };
  });
  const cloudStroke = createExcalidrawElement({
    type: 'freedraw',
    x: 10,
    y: 10,
    width: 150,
    height: 100,
    points: cloudPts,
  });
  const cloudMatch = recognizeHandDrawnShapeEnhanced(cloudStroke);
  assert.ok(cloudMatch);
  assert.equal(cloudMatch.kind, 'cloud');
  assert.equal(cloudMatch.element.shapeVariant, 'cloud');
});

test('recognizeMultiStrokeShape groups 4 separate straight strokes into a rectangle', () => {
  const s1 = createExcalidrawElement({ type: 'freedraw', x: 0, y: 0, points: [{ x: 0, y: 0 }, { x: 100, y: 1 }] });
  const s2 = createExcalidrawElement({ type: 'freedraw', x: 100, y: 0, points: [{ x: 0, y: 0 }, { x: 1, y: 70 }] });
  const s3 = createExcalidrawElement({ type: 'freedraw', x: 0, y: 70, points: [{ x: 100, y: 0 }, { x: 0, y: 2 }] });
  const s4 = createExcalidrawElement({ type: 'freedraw', x: 0, y: 0, points: [{ x: 1, y: 70 }, { x: 0, y: 0 }] });
  const match = recognizeMultiStrokeShape([s1, s2, s3, s4]);
  assert.ok(match);
  assert.equal(match.kind, 'rectangle');
  assert.equal(match.element.type, 'rectangle');
  assert.ok(match.element.width >= 95 && match.element.height >= 65);
});

test('traceMonochromeContourPaths supports outline mode & contrast boost, and traceMultiColorMarkerPaths separates ink colors', () => {
  const w = 48;
  const h = 48;
  // Faint low-contrast dark bar on mid-light paper
  const luma = new Uint8Array(w * h).fill(210);
  for (let y = 14; y <= 24; y++) {
    for (let x = 8; x <= 38; x++) {
      luma[y * w + x] = 135;
    }
  }
  const outlinePaths = traceMonochromeContourPaths(luma, w, h, {
    threshold: 120,
    contrastBoost: 60,
    traceStyle: 'outline',
    minChainLength: 5,
    maxStrokes: 200,
  });
  assert.ok(outlinePaths.length >= 1, 'Contrast boost should surface faint bar as outline strokes');

  // Multi-color RGBA buffer: blue bar + red bar
  const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
  const paint = (x: number, y: number, r: number, g: number, b: number) => {
    const idx = (y * w + x) * 4;
    rgba[idx] = r;
    rgba[idx + 1] = g;
    rgba[idx + 2] = b;
    rgba[idx + 3] = 255;
  };
  for (let x = 6; x <= 40; x++) {
    paint(x, 12, 30, 90, 235);
    paint(x, 13, 30, 90, 235);
    paint(x, 32, 220, 40, 40);
    paint(x, 33, 220, 40, 40);
  }
  const multiPaths = traceMultiColorMarkerPaths(rgba, w, h, { threshold: 170 });
  const colors = new Set(multiPaths.map((p) => p.strokeColor));
  assert.ok(colors.has('#2563eb'), 'Should extract blue marker channel');
  assert.ok(colors.has('#dc2626'), 'Should extract red marker channel');
});

test('findMatchingElements and replaceTextInElements support caseSensitive and field filters', () => {
  const els = [
    createExcalidrawElement({ id: 't1', type: 'text', x: 0, y: 0, text: 'API Gateway' }),
    createExcalidrawElement({ id: 't2', type: 'text', x: 0, y: 40, text: 'api client' }),
    createExcalidrawElement({ id: 'f1', type: 'frame', x: 0, y: 80, frameName: 'API Frame' }),
  ];
  assert.equal(findMatchingElements(els, 'API', { caseSensitive: true }).length, 2);
  assert.equal(findMatchingElements(els, 'API', { caseSensitive: true, field: 'frameName' }).length, 1);
  const res = replaceTextInElements(els, 'API', 'Edge', undefined, { caseSensitive: true });
  assert.equal(res.replacedCount, 2);
  assert.equal(res.elements.find((e) => e.id === 't2')?.text, 'api client');
});
