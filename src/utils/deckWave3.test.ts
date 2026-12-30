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
import {
  DECK_BACKGROUND_PRESETS,
  DECK_PHOTO_FRAME_PRESETS,
  buildPhotoFrameElements,
  searchLocalDeckMedia,
} from './deckMediaCatalog';
import { getSlideBuildStepCount } from './deckEngine';

test('all 14 smart diagrams generate editable grouped canvas elements', () => {
  assert.equal(DECK_DIAGRAM_CATALOG.length, 14);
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

test('24+ art-directed template collections preserve core indices and adapt single slides to active brand style', () => {
  assert.ok(DECK_TEMPLATE_COLLECTIONS.length >= 12);
  assert.ok(
    DECK_TEMPLATE_COLLECTIONS.length >= 24,
    `Expected >= 24 template collections, got ${DECK_TEMPLATE_COLLECTIONS.length}`
  );

  const expectedCoreIds = [
    'startup-seed-pitch',
    'board-quarterly-review',
    'strategy-consulting-brief',
    'finance-annual-report',
    'marketing-campaign-plan',
    'enterprise-sales-proposal',
    'engineering-architecture-review',
    'university-research-lecture',
    'hr-onboarding-handbook',
    'conference-keynote-story',
    'creative-brand-guidelines',
    'product-launch-gtm',
  ];
  expectedCoreIds.forEach((id, idx) => {
    assert.equal(DECK_TEMPLATE_COLLECTIONS[idx]?.id, id);
  });

  const startup = buildDeckStateFromCollection(DECK_TEMPLATE_COLLECTIONS[0]);
  assert.ok(startup.slides.length >= 6);
  // Art direction verification: cover artwork, charts, tables, and varied layouts
  const allElements = startup.slides.flatMap((s) => s.elements || []);
  assert.ok(allElements.some((el) => el.kind === 'image' && typeof el.src === 'string' && el.src.startsWith('data:image/svg+xml')));
  assert.ok(allElements.some((el) => el.kind === 'chart' && Boolean(el.chartData)));
  assert.ok(allElements.some((el) => el.kind === 'table' && Boolean(el.tableData)));

  const categories = new Set(DECK_TEMPLATE_COLLECTIONS.map((c) => c.category));
  for (const requiredCat of ['Startups', 'Consulting', 'Business', 'Sales', 'Finance', 'Education', 'Events', 'Creative', 'Print', 'Social', 'Video']) {
    assert.ok(categories.has(requiredCat as typeof DECK_TEMPLATE_COLLECTIONS[number]['category']), `Missing category ${requiredCat}`);
  }

  const floraKit = DEFAULT_NAMED_BRAND_KITS.find((k) => k.id === 'bk_flora')!;
  const branded = applyBrandKitToDeckState(startup, floraKit);
  assert.equal(branded.brandKit.accentColor, floraKit.accentColor);
  assert.equal(branded.brandKit.headingFont, 'editorial');
  const adapted = adaptSlideToDeckStyle(DECK_TEMPLATE_COLLECTIONS[2].slides[1], branded);
  assert.notEqual(adapted.id, DECK_TEMPLATE_COLLECTIONS[2].slides[1].id);
  const kicker = adapted.elements?.find((e) => e.role === 'kicker');
  assert.equal(kicker?.color, floraKit.accentColor);
});

test('media catalog exposes background presets, photo frames, and local media fallback search', () => {
  assert.ok(DECK_BACKGROUND_PRESETS.length >= 10);
  assert.ok(DECK_PHOTO_FRAME_PRESETS.length >= 6);
  const pillFrame = buildPhotoFrameElements('pill', 100, 120);
  assert.equal(pillFrame.length, 1);
  assert.ok(pillFrame[0].src?.startsWith('data:image/svg+xml'));
  assert.equal(pillFrame[0].frameShape, 'pill');

  assert.ok(searchLocalDeckMedia('photo', 'bauhaus', 1, 10).length > 0);
  assert.ok(searchLocalDeckMedia('video', '', 1, 10).length > 0);
  assert.ok(searchLocalDeckMedia('icon', 'rocket', 1, 10).length > 0);
  assert.ok(searchLocalDeckMedia('audio', 'keynote', 1, 10).length > 0);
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
