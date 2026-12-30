import test from 'node:test';
import assert from 'node:assert/strict';
import { DECK_DIAGRAM_CATALOG, buildDeckDiagramElements } from './deckDiagrams';
import { BUILT_IN_DECK_COMPONENTS, instantiateDeckComponent } from './deckComponents';
import { DEFAULT_NAMED_BRAND_KITS, applyBrandKitToDeckState } from './deckBrandKits';
import {
  DECK_TEMPLATE_COLLECTIONS,
  adaptSlideToDeckStyle,
  buildDeckStateFromCollection,
} from './deckTemplates';
import { getSlideBuildStepCount } from './deckEngine';

test('all 9 smart diagrams generate editable grouped canvas elements', () => {
  assert.equal(DECK_DIAGRAM_CATALOG.length, 9);
  for (const meta of DECK_DIAGRAM_CATALOG) {
    const els = buildDeckDiagramElements(meta.id, 1280, 720, 5);
    assert.ok(els.length >= 4, `${meta.id} should create multiple editable elements`);
    assert.ok(els.every((e) => Boolean(e.groupId)), `${meta.id} elements should share groupId`);
  }
});

test('reusable components instantiate cleanly with unique IDs and offset coordinates', () => {
  const first = BUILT_IN_DECK_COMPONENTS[0];
  const instA = instantiateDeckComponent(first, 100, 100, 1);
  const instB = instantiateDeckComponent(first, 250, 180, 10);
  assert.notEqual(instA[0].id, instB[0].id);
  assert.notEqual(instA[0].groupId, instB[0].groupId);
  assert.equal(instB[0].x - instA[0].x, 150);
});

test('12 template collections build valid decks and adapt single slides to active brand style', () => {
  assert.equal(DECK_TEMPLATE_COLLECTIONS.length, 12);
  const startup = buildDeckStateFromCollection(DECK_TEMPLATE_COLLECTIONS[0]);
  assert.ok(startup.slides.length >= 6);
  const floraKit = DEFAULT_NAMED_BRAND_KITS.find((k) => k.id === 'bk_flora')!;
  const branded = applyBrandKitToDeckState(startup, floraKit);
  assert.equal(branded.brandKit.accentColor, floraKit.accentColor);
  assert.equal(branded.brandKit.headingFont, 'editorial');
  const adapted = adaptSlideToDeckStyle(DECK_TEMPLATE_COLLECTIONS[2].slides[1], branded);
  assert.notEqual(adapted.id, DECK_TEMPLATE_COLLECTIONS[2].slides[1].id);
  const kicker = adapted.elements?.find((e) => e.role === 'kicker');
  assert.equal(kicker?.color, floraKit.accentColor);
});

test('getSlideBuildStepCount gates only on-click animated elements and ignores with-previous/after-previous', () => {
  const startup = buildDeckStateFromCollection(DECK_TEMPLATE_COLLECTIONS[0]);
  const slide = structuredClone(startup.slides[0]);
  slide.stepBuildEnabled = false;
  slide.elements = [
    {
      id: 'el_auto',
      kind: 'text',
      x: 10,
      y: 10,
      width: 200,
      height: 50,
      text: 'Auto',
      animation: { enter: 'fade', trigger: 'with-previous', order: 4, durationMs: 400, delayMs: 0 },
    },
    {
      id: 'el_after',
      kind: 'text',
      x: 10,
      y: 70,
      width: 200,
      height: 50,
      text: 'After',
      animation: { enter: 'rise', trigger: 'after-previous', order: 5, durationMs: 400, delayMs: 0 },
    },
  ];
  assert.equal(getSlideBuildStepCount(slide), 1);

  slide.elements.push({
    id: 'el_click',
    kind: 'text',
    x: 10,
    y: 140,
    width: 200,
    height: 50,
    text: 'Click reveal',
    animation: { enter: 'pop', trigger: 'on-click', order: 3, durationMs: 400, delayMs: 0 },
  });
  assert.equal(getSlideBuildStepCount(slide), 3);
});
