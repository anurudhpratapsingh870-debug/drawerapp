import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MODE_AESTHETIC_PRESETS,
  MOBILE_FRAME_SAFE_AREA_TOP,
  SKETCH_CURATED_PALETTES,
  SKETCH_WIREFRAME_CATALOG,
  createCalloutPinElement,
  createSpeechBubbleElement,
  createThoughtCloudElement,
  createHandDrawnBracketElement,
  createDividerLineElement,
  createIndexCardElement,
  createStoryboardFrameElement,
  createWireframeKitElement,
  formatCircledCalloutNumber,
  resolveSketchPaletteForTheme,
} from './workspaceModeEngine';
import { spawnMindmapBranch } from './canvasProEngine';
import {
  createExcalidrawElement,
  exportElementsToSVGString,
  extractSceneFromCalqueSVG,
} from './excalidrawEngine';
import { CANVAS_TEMPLATES, instantiateCanvasTemplate } from './canvasTemplates';
import { freedrawToSvgFragment } from './traceInkGeometry';
import { buildRoundedElbowPath, buildSquircleSvgPath } from './sketchDefaults';

describe('Sketch Sub-App Visual Identity & Curated Palettes', () => {
  it('defines locked modern Sketch light theme and Pro Dark theme defaults', () => {
    const sketch = MODE_AESTHETIC_PRESETS.sketch;
    assert.equal(sketch.light.canvasBg, '#F5F6F8');
    assert.equal(sketch.light.defaultStroke, '#111827');
    assert.equal(sketch.light.accentColor, '#2563EB');
    assert.equal(sketch.light.gridStyle, 'dots');

    assert.equal(sketch.dark.canvasBg, '#0E1014');
    assert.equal(sketch.dark.defaultStroke, '#F3F4F6');
    assert.equal(sketch.dark.accentColor, '#3B82F6');
    assert.equal(sketch.dark.gridStyle, 'dots');
  });

  it('provides the 4 curated Sketch ink palettes (Ink & Paper, Earth Terracotta, Chalk Dark, Cobalt Architectural)', () => {
    const names = SKETCH_CURATED_PALETTES.map((p) => p.label);
    assert.deepEqual(names, ['Ink & Paper', 'Earth Terracotta', 'Chalk Dark', 'Cobalt Architectural']);
    const inkPaper = SKETCH_CURATED_PALETTES.find((p) => p.id === 'ink-paper')!;
    const chalkDark = SKETCH_CURATED_PALETTES.find((p) => p.id === 'chalk-dark')!;
    const cobalt = SKETCH_CURATED_PALETTES.find((p) => p.id === 'cobalt-architectural')!;
    assert.equal(inkPaper.canvasBg, '#FAF7F2');
    assert.equal(inkPaper.targetTheme, 'light');
    assert.equal(chalkDark.canvasBg, '#161514');
    assert.equal(chalkDark.targetTheme, 'dark');
    assert.equal(cobalt.canvasBg, '#F4F7FC');
    assert.equal(cobalt.targetTheme, 'light');
  });
});

describe('Sketch Kit Insertables & Mobile Frame Safe Area', () => {
  it('auto-increments numbered Callout Pins (①, ②, ③) with editable note text', () => {
    const pin1 = createCalloutPinElement({ x: 100, y: 100 }, [], 'light');
    assert.equal(pin1.calloutNumber, 1);
    assert.equal(formatCircledCalloutNumber(1), '①');
    assert.equal(pin1.shapeVariant, 'callout');
    assert.ok(pin1.text && pin1.text.length > 0);

    const pin2 = createCalloutPinElement({ x: 140, y: 140 }, [pin1], 'light');
    assert.equal(pin2.calloutNumber, 2);
    assert.equal(formatCircledCalloutNumber(2), '②');

    const pin3 = createCalloutPinElement({ x: 180, y: 180 }, [pin1, pin2], 'light', 'Review CTA');
    assert.equal(pin3.calloutNumber, 3);
    assert.equal(formatCircledCalloutNumber(3), '③');
    assert.equal(pin3.text, 'Review CTA');
  });

  it('builds all Sketch Kit editorial & wireframe primitives cleanly', () => {
    const center = { x: 300, y: 240 };
    const bubble = createSpeechBubbleElement(center, 'light');
    assert.equal(bubble.shapeVariant, 'speech-bubble');

    const cloud = createThoughtCloudElement(center, 'light');
    assert.equal(cloud.shapeVariant, 'cloud');

    const braceLeft = createHandDrawnBracketElement(center, 'light', '{');
    assert.equal(braceLeft.shapeVariant, 'curly-brace');
    const braceRight = createHandDrawnBracketElement(center, 'light', '}');
    assert.equal(braceRight.shapeVariant, 'curly-brace');

    const divider = createDividerLineElement(center, 'light');
    assert.equal(divider.shapeVariant, 'divider-line');

    const indexCard = createIndexCardElement(center, 'light');
    assert.equal(indexCard.shapeVariant, 'index-card');

    const storyboard = createStoryboardFrameElement(center, 'light', 2);
    assert.equal(storyboard.shapeVariant, 'storyboard-frame');

    const phone = createWireframeKitElement('wire-phone', center, [], 'light');
    assert.equal(phone.shapeVariant, 'phone');
    assert.ok(MOBILE_FRAME_SAFE_AREA_TOP >= 38, 'Mobile frame content safe-area must clear speaker notch');

    const browser = createWireframeKitElement('wire-browser', center, [], 'light');
    assert.equal(browser.shapeVariant, 'browser');

    const card = createWireframeKitElement('wire-card', center, [], 'light');
    assert.equal(card.shapeVariant, 'wire-card');

    const ids = SKETCH_WIREFRAME_CATALOG.map((w) => w.id);
    assert.ok(ids.includes('wire-phone'));
    assert.ok(ids.includes('wire-browser'));
    assert.ok(ids.includes('wire-card'));
    assert.ok(ids.includes('wire-input'));
    assert.ok(ids.includes('wire-button'));
  });
});

describe('Sketch Mind-Map Branching (Tab Child / Enter Sibling)', () => {
  it('spawns organic curved child and sibling nodes in Sketch mode', () => {
    const root = createExcalidrawElement({
      id: 'root_1',
      type: 'ellipse',
      x: 400,
      y: 300,
      width: 200,
      height: 90,
      text: 'Central Concept',
    });

    const childBranch = spawnMindmapBranch([root], root, 'child', {
      workspaceMode: 'sketch',
      theme: 'light',
    });
    assert.equal(childBranch.node.mindmapParentId, root.id);
    assert.equal(childBranch.arrow.arrowRouting, 'curved');
    assert.equal(childBranch.arrow.startBinding?.elementId, root.id);
    assert.equal(childBranch.arrow.endBinding?.elementId, childBranch.node.id);
    assert.equal(childBranch.node.roughness, 1);

    const siblingBranch = spawnMindmapBranch(
      [root, childBranch.arrow, childBranch.node],
      childBranch.node,
      'sibling',
      { workspaceMode: 'sketch', theme: 'light' }
    );
    assert.equal(siblingBranch.node.mindmapParentId, root.id);
    assert.equal(siblingBranch.arrow.arrowRouting, 'curved');
    assert.equal(siblingBranch.arrow.startBinding?.elementId, root.id);
    assert.equal(siblingBranch.arrow.endBinding?.elementId, siblingBranch.node.id);
    assert.notEqual(siblingBranch.node.y, childBranch.node.y);
  });
});

describe('Sketch-First Starter Templates', () => {
  it('exposes the 3 requested Sketch starter boards with intact elements and remapped bindings', () => {
    const sketchTemplates = CANVAS_TEMPLATES.filter((t) => t.category === 'sketch');
    assert.equal(sketchTemplates.length, 3);
    assert.deepEqual(
      sketchTemplates.map((t) => t.title),
      [
        'Visual Idea Mind Map',
        'Mobile App 3-Screen Storyboard',
        'Concept & Book Sketchnotes',
      ]
    );

    const storyboard = instantiateCanvasTemplate('sketch-mobile-storyboard');
    const phones = storyboard.elements.filter((e) => e.shapeVariant === 'phone');
    const callouts = storyboard.elements.filter((e) => e.shapeVariant === 'callout');
    assert.equal(phones.length, 3);
    assert.equal(callouts.length, 3);

    const sketchnotes = instantiateCanvasTemplate('sketch-concept-notes');
    assert.ok(sketchnotes.elements.some((e) => e.shapeVariant === 'cloud'));
    assert.ok(sketchnotes.elements.some((e) => e.shapeVariant === 'curly-brace'));
    assert.ok(sketchnotes.elements.some((e) => e.shapeVariant === 'index-card'));
    assert.ok(sketchnotes.elements.some((e) => e.shapeVariant === 'speech-bubble'));
  });
});

describe('Calque Trace Parity: Dark Cobalt Palette, SVG Round-Trip, Brush Taper & Geometry', () => {
  it('preserves dark architectural canvas when applying Cobalt Architectural in dark mode', () => {
    const cobalt = SKETCH_CURATED_PALETTES.find((p) => p.id === 'cobalt-architectural')!;
    const darkCobalt = resolveSketchPaletteForTheme(cobalt, 'dark');
    assert.equal(darkCobalt.targetTheme, 'dark');
    assert.equal(darkCobalt.canvasBg, '#0B1220');
    assert.equal(darkCobalt.defaultInk, '#93C5FD');

    const lightCobalt = resolveSketchPaletteForTheme(cobalt, 'light');
    assert.equal(lightCobalt.targetTheme, 'light');
    assert.equal(lightCobalt.canvasBg, '#F4F7FC');
  });

  it('embeds lossless Calque scene metadata in exported SVG and restores editable attributes cleanly', () => {
    const washiStroke = createExcalidrawElement({
      id: 'washi_1',
      type: 'freedraw',
      x: 40,
      y: 50,
      width: 120,
      height: 20,
      strokeColor: '#2563EB',
      strokeWidth: 4,
      brushStyle: 'washi',
      washiPattern: 'botanical',
      points: [
        { x: 0, y: 0 },
        { x: 60, y: 10 },
        { x: 120, y: 4 },
      ],
    });
    const maskedImage = createExcalidrawElement({
      id: 'img_1',
      type: 'image',
      x: 200,
      y: 40,
      width: 160,
      height: 120,
      imageDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      imageMask: 'squircle',
      imageCrop: { left: 0.1, top: 0.05, right: 0.1, bottom: 0.05 },
    });
    const elbowArrow = createExcalidrawElement({
      id: 'arr_1',
      type: 'arrow',
      x: 40,
      y: 220,
      width: 180,
      height: 80,
      arrowRouting: 'elbow',
      roundness: true,
      points: [
        { x: 0, y: 0 },
        { x: 180, y: 80 },
      ],
    });

    const svg = exportElementsToSVGString([washiStroke, maskedImage, elbowArrow], '#0B1220');
    assert.ok(svg.includes('data-calque-scene="'));
    assert.ok(svg.includes('data-washi-pattern="botanical"'));
    assert.ok(svg.includes('<clipPath id="imgclip_img_1">'));

    const restored = extractSceneFromCalqueSVG(svg);
    assert.ok(restored);
    assert.equal(restored!.appState?.viewBackgroundColor, '#0B1220');
    assert.equal(restored!.elements.length, 3);
    const rWashi = restored!.elements.find((e) => e.id === 'washi_1')!;
    const rImg = restored!.elements.find((e) => e.id === 'img_1')!;
    const rArr = restored!.elements.find((e) => e.id === 'arr_1')!;
    assert.equal(rWashi.washiPattern, 'botanical');
    assert.equal(rImg.imageMask, 'squircle');
    assert.deepEqual(rImg.imageCrop, { left: 0.1, top: 0.05, right: 0.1, bottom: 0.05 });
    assert.equal(rArr.arrowRouting, 'elbow');
  });

  it('renders SVG washi tape patterns and tapered marker/fineliner ink outlines', () => {
    const basePts = [
      { x: 0, y: 0 },
      { x: 24, y: 8 },
      { x: 52, y: 4 },
      { x: 84, y: 12 },
    ];
    const gridWashi = createExcalidrawElement({
      id: 'w_grid',
      type: 'freedraw',
      x: 10,
      y: 10,
      brushStyle: 'washi',
      washiPattern: 'grid',
      strokeWidth: 4,
      points: basePts,
    });
    const botanicalWashi = createExcalidrawElement({
      id: 'w_bot',
      type: 'freedraw',
      x: 10,
      y: 10,
      brushStyle: 'washi',
      washiPattern: 'botanical',
      strokeWidth: 4,
      points: basePts,
    });
    const markerInk = createExcalidrawElement({
      id: 'm_ink',
      type: 'freedraw',
      x: 10,
      y: 10,
      brushStyle: 'marker',
      strokeWidth: 4,
      points: basePts,
    });
    const finelinerInk = createExcalidrawElement({
      id: 'f_ink',
      type: 'freedraw',
      x: 10,
      y: 10,
      brushStyle: 'fineliner',
      strokeWidth: 2,
      points: basePts,
    });

    assert.ok(freedrawToSvgFragment(gridWashi, 1).includes('data-washi-pattern="grid"'));
    assert.ok(freedrawToSvgFragment(botanicalWashi, 1).includes('<ellipse'));
    assert.ok(freedrawToSvgFragment(markerInk, 1).includes('Z" fill='));
    assert.ok(freedrawToSvgFragment(finelinerInk, 1).includes('Z" fill='));
  });

  it('builds valid squircle and rounded elbow SVG paths', () => {
    const squircle = buildSquircleSvgPath(10, 20, 120, 90);
    assert.ok(squircle.startsWith('M '));
    assert.ok(squircle.includes('C '));
    assert.ok(squircle.endsWith('Z'));

    const elbow = buildRoundedElbowPath(
      [
        { x: 0, y: 0 },
        { x: 80, y: 0 },
        { x: 80, y: 60 },
      ],
      16
    );
    assert.ok(elbow.startsWith('M 0 0'));
    assert.ok(elbow.includes('Q 80 0,'));
    assert.ok(elbow.endsWith('L 80 60'));
  });
});
