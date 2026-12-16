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
} from './workspaceModeEngine';
import { spawnMindmapBranch } from './canvasProEngine';
import { createExcalidrawElement } from './excalidrawEngine';
import { CANVAS_TEMPLATES, instantiateCanvasTemplate } from './canvasTemplates';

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
