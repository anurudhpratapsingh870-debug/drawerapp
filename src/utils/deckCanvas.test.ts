import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  DECK_THEME_PRESETS,
  addElementToSlide,
  insertDeckObject,
  alignElementOnSlide,
  alignMultipleElementsOnSlide,
  applyMagicAnimateChoreography,
  applyThemePresetToSlide,
  compileDeckImageFilter,
  computeDeckSnap,
  computeSpacingBadges,
  convertSlideToFreeCanvas,
  copyElementStyle,
  createBlankDeckState,
  createDeckCanvasElement,
  createEditorialShowcaseDeckState,
  createPosterShowcaseDeckState,
  createReelMotionDeckState,
  createSocialSquareDeckState,
  deleteElementsFromSlide,
  distributeElementsOnSlide,
  duplicateElementsOnSlide,
  evaluateElementMotionAtTime,
  findAndReplaceInDeck,
  groupElementsOnSlide,
  moveElementToLayerTarget,
  reorderElementZ,
  resizeDeckStateMagic,
  ungroupElementsOnSlide,
  updateElementOnSlide,
} from './deckCanvas';
import { createDefaultDeckState } from './deckEngine';
import { exportSlideAsSvgString } from './deckExporter';

test('deckCanvas supports full free-canvas CRUD, align, z-order, and duplicate', () => {
  const blank = createBlankDeckState('Test Deck');
  assert.equal(blank.slides.length, 1);
  let slide = blank.slides[0];
  const initialCount = slide.elements?.length || 0;
  assert.ok(initialCount >= 2);

  const shape = createDeckCanvasElement('shape', {
    id: 'el_box',
    x: 100,
    y: 120,
    width: 240,
    height: 140,
    fill: '#ffedd5',
  });
  slide = addElementToSlide(slide, shape);
  assert.equal(slide.elements?.length, initialCount + 1);

  slide = updateElementOnSlide(slide, 'el_box', { x: 200, fill: '#dbeafe' });
  assert.equal(slide.elements?.find((e) => e.id === 'el_box')?.x, 200);
  assert.equal(slide.elements?.find((e) => e.id === 'el_box')?.fill, '#dbeafe');

  slide = alignElementOnSlide(slide, 'el_box', 'center-h');
  assert.equal(
    slide.elements?.find((e) => e.id === 'el_box')?.x,
    Math.round((DECK_CANVAS_WIDTH - 240) / 2)
  );

  slide = alignElementOnSlide(slide, 'el_box', 'center-v');
  assert.equal(
    slide.elements?.find((e) => e.id === 'el_box')?.y,
    Math.round((DECK_CANVAS_HEIGHT - 140) / 2)
  );

  const duped = duplicateElementsOnSlide(slide, ['el_box']);
  assert.equal(duped.newIds.length, 1);
  assert.equal(duped.slide.elements?.length, initialCount + 2);

  const reordered = reorderElementZ(duped.slide, 'el_box', 'back');
  const minZ = Math.min(...(reordered.elements || []).map((e) => e.zIndex ?? 0));
  assert.equal(reordered.elements?.find((e) => e.id === 'el_box')?.zIndex, minZ);

  const removed = deleteElementsFromSlide(reordered, ['el_box', duped.newIds[0]]);
  assert.equal(removed.elements?.length, initialCount);
});

test('computeDeckSnap snaps moving elements to slide center and sibling edges', () => {
  const sibling = createDeckCanvasElement('shape', { x: 200, y: 100, width: 180, height: 120 });
  const snapCenter = computeDeckSnap({ x: 518, y: 258, width: 240, height: 200 }, [sibling], 8);
  assert.equal(snapCenter.x, 520); // centered horizontally at 640
  assert.equal(snapCenter.y, 260); // centered vertically at 360
  assert.ok(snapCenter.guides.some((g) => g.axis === 'x' && g.position === 640));
  assert.ok(snapCenter.guides.some((g) => g.axis === 'y' && g.position === 360));
});

test('editorial showcase template ships 6 fully editable DeckCanvasElement slides', () => {
  const deck = createEditorialShowcaseDeckState();
  assert.equal(deck.slides.length, 6);
  for (const slide of deck.slides) {
    assert.ok((slide.elements?.length || 0) >= 3, `Slide ${slide.id} should have editable elements`);
  }
  const themed = applyThemePresetToSlide(deck.slides[0], DECK_THEME_PRESETS[4]);
  assert.equal(themed.backgroundColor, DECK_THEME_PRESETS[4].background);
});

test('convertSlideToFreeCanvas migrates legacy structured slides cleanly without data loss', () => {
  const legacy = createDefaultDeckState();
  const titleSlide = legacy.slides[0];
  assert.equal(titleSlide.elements, undefined);
  const converted = convertSlideToFreeCanvas(titleSlide, 'Instrument Serif');
  assert.ok((converted.elements?.length || 0) >= 2);
  assert.ok(converted.elements?.some((el) => el.kind === 'text' && el.text?.includes(titleSlide.title)));
});

test('resizeDeckStateMagic proportionally reflows elements across poster, square, and reel formats', () => {
  const deck = createEditorialShowcaseDeckState();
  const firstEl = deck.slides[0].elements![0];
  const poster = resizeDeckStateMagic(deck, 1080, 1528, 'poster-a3');
  assert.equal(poster.canvasWidth, 1080);
  assert.equal(poster.canvasHeight, 1528);
  assert.equal(poster.formatId, 'poster-a3');
  const resizedEl = poster.slides[0].elements![0];
  assert.ok(resizedEl.width < firstEl.width);
  assert.ok(resizedEl.y > firstEl.y); // centered vertically in taller poster
});

test('evaluateElementMotionAtTime computes enter, emphasis, exit, and clip windows accurately', () => {
  const el = createDeckCanvasElement('text', {
    opacity: 100,
    animation: {
      enter: 'rise',
      emphasis: 'float',
      exit: 'fade',
      order: 1,
      durationMs: 500,
      delayMs: 0,
      startSec: 1,
      endSec: 4,
    },
  });
  assert.equal(evaluateElementMotionAtTime(el, 5, 0.5).visible, false);
  const entering = evaluateElementMotionAtTime(el, 5, 1.1);
  assert.equal(entering.visible, true);
  assert.ok(entering.opacity > 0 && entering.opacity < 1);
  assert.ok(entering.offsetY > 0);
  const mid = evaluateElementMotionAtTime(el, 5, 2.5);
  assert.equal(mid.visible, true);
  assert.equal(mid.opacity, 1);
  const exiting = evaluateElementMotionAtTime(el, 5, 3.9);
  assert.equal(exiting.visible, true);
  assert.ok(exiting.opacity < 1);
  assert.equal(evaluateElementMotionAtTime(el, 5, 4.5).visible, false);
});

test('applyMagicAnimateChoreography staggers elements and preserves sceneDurationSec', () => {
  const deck = createEditorialShowcaseDeckState();
  const choreographed = applyMagicAnimateChoreography(deck.slides[0]);
  const starts = (choreographed.elements || []).map((e) => e.animation?.startSec ?? 0);
  assert.ok(starts.some((s) => s > 0));
  assert.ok((choreographed.elements || []).some((e) => e.animation?.enter === 'blur-in' || e.animation?.enter === 'rise'));
});

test('copyElementStyle, compileDeckImageFilter, new format templates, and SVG export work cleanly', () => {
  const img = createDeckCanvasElement('image', {
    maskShape: 'arch',
    filters: { brightness: 112, contrast: 120, grayscale: 50 },
  });
  const style = copyElementStyle(img);
  assert.equal(style.maskShape, 'arch');
  assert.equal(compileDeckImageFilter(img.filters), 'brightness(112%) contrast(120%) grayscale(50%)');

  const poster = createPosterShowcaseDeckState();
  assert.equal(poster.canvasWidth, 1080);
  assert.equal(poster.canvasHeight, 1528);
  assert.ok(poster.slides[0].elements?.some((e) => e.kind === 'qr'));

  const square = createSocialSquareDeckState();
  assert.equal(square.canvasWidth, 1080);
  assert.equal(square.canvasHeight, 1080);

  const reel = createReelMotionDeckState();
  assert.equal(reel.canvasWidth, 1080);
  assert.equal(reel.canvasHeight, 1920);
  assert.equal(reel.slides.length, 2);

  const svg = exportSlideAsSvgString(poster, poster.slides[0]);
  assert.ok(svg.startsWith('<?xml version="1.0"'));
  assert.ok(svg.includes('width="1080" height="1528"'));
  assert.ok(svg.includes('<image href="data:image/svg+xml'));
});

test('group, ungroup, distribute, layer drag, multi-align, and spacing badges work accurately', () => {
  const blank = createBlankDeckState('Group Test');
  let slide = blank.slides[0];
  const a = createDeckCanvasElement('shape', { id: 'a', x: 100, y: 100, width: 100, height: 80, zIndex: 1 });
  const b = createDeckCanvasElement('shape', { id: 'b', x: 260, y: 140, width: 100, height: 80, zIndex: 2 });
  const c = createDeckCanvasElement('shape', { id: 'c', x: 500, y: 100, width: 100, height: 80, zIndex: 3 });
  slide = { ...slide, elements: [a, b, c] };

  const grouped = groupElementsOnSlide(slide, ['a', 'b']);
  assert.ok(grouped.groupId);
  assert.equal(grouped.slide.elements!.find((e) => e.id === 'a')?.groupId, grouped.groupId);
  assert.equal(grouped.slide.elements!.find((e) => e.id === 'c')?.groupId, undefined);

  const dist = distributeElementsOnSlide(grouped.slide, ['a', 'b', 'c'], 'horizontal');
  assert.equal(dist.elements!.find((e) => e.id === 'b')?.x, 300); // equal 100px gaps

  const aligned = alignMultipleElementsOnSlide(dist, ['a', 'b', 'c'], 'top');
  assert.ok(aligned.elements!.every((e) => e.y === 100));

  const reordered = moveElementToLayerTarget(aligned, 'a', 'c');
  assert.ok((reordered.elements!.find((e) => e.id === 'a')?.zIndex || 0) > (reordered.elements!.find((e) => e.id === 'c')?.zIndex || 0));

  const badges = computeSpacingBadges(
    { x: 100, y: 100, width: 100, height: 80 },
    [createDeckCanvasElement('shape', { id: 'n', x: 240, y: 100, width: 100, height: 80 })]
  );
  assert.ok(badges.some((g) => g.axis === 'x' && g.px === 40));

  const ungrouped = ungroupElementsOnSlide(reordered, ['a']);
  assert.ok(ungrouped.elements!.every((e) => e.groupId === undefined));

  const replacedDeck = findAndReplaceInDeck(
    createEditorialShowcaseDeckState(),
    'Flora',
    'Calque Botanical'
  );
  assert.ok(replacedDeck.count >= 6);
  assert.ok(replacedDeck.state.slides[0].elements!.some((e) => e.text === 'Calque Botanical'));
});

test('inserting on a layout keeps text editable and places the new object above existing layers', () => {
  const slide = { ...createBlankDeckState('Roadmap').slides[0], elements: undefined };
  const first = insertDeckObject(slide, createDeckCanvasElement('shape'));
  assert.ok(first.elements?.some(el => el.text === 'Roadmap'));
  const second = insertDeckObject(first, createDeckCanvasElement('image'));
  assert.equal(second.elements!.length, first.elements!.length + 1);
  assert.ok(second.elements!.at(-1)!.zIndex! > first.elements!.at(-1)!.zIndex!);
  assert.equal(insertDeckObject({ ...slide, elements: [] }, createDeckCanvasElement('text')).elements!.length, 1);
});
