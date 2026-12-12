import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANVAS_TEMPLATES,
  buildCleanSkeletonElements,
  cleanDanglingBindings,
  cloneElementsWithRemappedBindings,
  computeInitialTemplateViewport,
  computeNonOverlappingInsertOrigin,
  computeTemplatePreviewSummary,
  expandSelectionWithFrameChildren,
  filterCanvasTemplates,
  getSubcategoriesForCategory,
  hydrateStoredCustomTemplate,
  instantiateCanvasTemplate,
} from './canvasTemplates';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';

test('CANVAS_TEMPLATES provides Blank plus pre-built templates across categories', () => {
  assert.equal(CANVAS_TEMPLATES.length, 26);

  const byCategory = CANVAS_TEMPLATES.reduce<Record<string, number>>((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + 1;
    return acc;
  }, {});

  assert.equal(byCategory.blank, 1);
  assert.equal(byCategory.sketch, 3);
  assert.equal(byCategory.workshop, 2);
  assert.equal(byCategory.architecture, 5);
  assert.equal(byCategory.flowchart, 5);
  assert.equal(byCategory.data, 3);
  assert.equal(byCategory.engineering, 3);
  assert.equal(byCategory.planning, 4);

  for (const tpl of CANVAS_TEMPLATES) {
    assert.ok(tpl.title.length > 0, `Template ${tpl.id} must have a title`);
    assert.ok(tpl.subcategory.length > 0, `Template ${tpl.id} must have a subcategory`);
    const result = instantiateCanvasTemplate(tpl.id);

    if (tpl.id === 'blank') {
      assert.equal(result.elements.length, 0);
      continue;
    }

    assert.ok(result.elements.length >= 6, `Template ${tpl.id} should have rich starter shapes`);

    const idSet = new Set(result.elements.map((el) => el.id));
    assert.equal(
      idSet.size,
      result.elements.length,
      `Template ${tpl.id} must produce globally unique element IDs`
    );

    let boundArrowCount = 0;
    for (const el of result.elements) {
      if (el.startBinding) {
        assert.ok(
          idSet.has(el.startBinding.elementId),
          `Template ${tpl.id} arrow ${el.id} has valid startBinding`
        );
        boundArrowCount += 1;
      }
      if (el.endBinding) {
        assert.ok(
          idSet.has(el.endBinding.elementId),
          `Template ${tpl.id} arrow ${el.id} has valid endBinding`
        );
        boundArrowCount += 1;
      }
    }

    if (!tpl.id.startsWith('sketch-') && !tpl.id.startsWith('workshop-')) {
      assert.ok(
        boundArrowCount >= 2,
        `Template ${tpl.id} should include bound connectors so shapes stay connected when dragged`
      );
    }
  }
});

test('instantiateCanvasTemplate generates fresh non-colliding IDs across repeated calls and supports skeleton variant', () => {
  const populatedA = instantiateCanvasTemplate('arch-microservices', { variant: 'populated' });
  const populatedB = instantiateCanvasTemplate('arch-microservices', { variant: 'populated' });
  const skeleton = instantiateCanvasTemplate('arch-microservices', { variant: 'skeleton' });

  const idsA = new Set(populatedA.elements.map((e) => e.id));
  for (const el of populatedB.elements) {
    assert.ok(!idsA.has(el.id), 'Repeated instantiations must not collide on element IDs');
  }

  assert.equal(skeleton.elements.length, populatedA.elements.length);
  const skeletonTexts = skeleton.elements
    .filter((e) => e.type !== 'frame' && e.type !== 'arrow' && e.type !== 'line')
    .map((e) => e.text || '');
  assert.ok(
    skeletonTexts.some((t) => /^(Step|Store|Actor|External|Decision|Note)\s+\d+/.test(t)),
    'Skeleton variant should replace domain labels with crisp structural placeholders'
  );
  assert.ok(
    !skeletonTexts.some((t) => t.includes('Auth Service')),
    'Skeleton variant should strip pre-populated domain copy'
  );

  // Verify bindings remain valid in skeleton variant
  const skelIds = new Set(skeleton.elements.map((e) => e.id));
  for (const el of skeleton.elements) {
    if (el.startBinding) assert.ok(skelIds.has(el.startBinding.elementId));
    if (el.endBinding) assert.ok(skelIds.has(el.endBinding.elementId));
  }
});

test('buildCleanSkeletonElements preserves geometry, connectors, and frames', () => {
  const source = CANVAS_TEMPLATES.find((t) => t.id === 'flow-swimlane-order')!.previewElements;
  const skeleton = buildCleanSkeletonElements(source);

  assert.equal(skeleton.length, source.length);
  const frames = skeleton.filter((e) => e.type === 'frame');
  assert.ok(frames.length >= 2);
  assert.equal(frames[0].frameName, 'Section 1');
});

test('instantiateCanvasTemplate supports custom templates and world-coordinate offsets', () => {
  const custom = hydrateStoredCustomTemplate({
    id: 'custom_test_1',
    title: 'Team Edge Gateway',
    defaultCanvasTitle: 'Edge Gateway Architecture',
    category: 'architecture',
    subcategory: 'Team Standard',
    description: 'Reusable team edge setup',
    tags: ['Custom', 'Edge'],
    recommendedGridStyle: 'grid',
    createdAt: 'Dec 11, 2026',
    elements: [
      createExcalidrawElement({
        id: 'n1',
        type: 'rectangle',
        x: 100,
        y: 100,
        width: 140,
        height: 60,
        text: 'Edge Proxy',
      }),
    ],
  });

  const result = instantiateCanvasTemplate('custom_test_1', {
    customTemplates: [custom],
    offset: { x: 400, y: 150 },
  });

  assert.equal(result.defaultTitle, 'Edge Gateway Architecture');
  assert.equal(result.gridStyle, 'grid');
  assert.equal(result.elements.length, 1);
  assert.equal(result.elements[0].x, 500);
  assert.equal(result.elements[0].y, 250);
});

test('computeNonOverlappingInsertOrigin places inserted diagrams cleanly to the right with no overlap', () => {
  const existing = instantiateCanvasTemplate('arch-microservices').elements;
  const incoming = CANVAS_TEMPLATES.find((t) => t.id === 'data-er-schema')!.previewElements;

  const { offsetX, offsetY } = computeNonOverlappingInsertOrigin(existing, incoming);
  const placed = instantiateCanvasTemplate('data-er-schema', {
    offset: { x: offsetX, y: offsetY },
  }).elements;

  let existingMaxX = -Infinity;
  for (const el of existing) {
    existingMaxX = Math.max(existingMaxX, getNormalizedBounds(el).maxX);
  }

  let placedMinX = Infinity;
  for (const el of placed) {
    placedMinX = Math.min(placedMinX, getNormalizedBounds(el).minX);
  }

  assert.ok(
    placedMinX >= existingMaxX + 100,
    `Inserted template (${placedMinX}) should sit cleanly right of existing canvas (${existingMaxX})`
  );
});

test('filterCanvasTemplates supports categories, subcategories, synonyms, favourites, and recents', () => {
  const featured = filterCanvasTemplates(CANVAS_TEMPLATES, 'featured', '');
  assert.ok(featured.length >= 5);
  assert.ok(featured.every((t) => t.featured));

  const postgresMatches = filterCanvasTemplates(CANVAS_TEMPLATES, 'all', 'postgres');
  assert.ok(
    postgresMatches.some((t) => t.id === 'data-er-schema' || t.id === 'data-etl-warehouse'),
    'Synonym search for postgres should match database templates'
  );

  const objectStorageMatches = filterCanvasTemplates(CANVAS_TEMPLATES, 'all', 'object storage');
  assert.ok(
    objectStorageMatches.length >= 1,
    'Synonym search for object storage should surface cloud/storage templates'
  );

  const c4Matches = filterCanvasTemplates(CANVAS_TEMPLATES, 'architecture', 'c4');
  assert.ok(c4Matches.some((t) => t.id === 'arch-c4-container'));

  const archSubs = getSubcategoriesForCategory(CANVAS_TEMPLATES, 'architecture');
  assert.ok(archSubs.includes('Cloud & APIs'));

  const subFiltered = filterCanvasTemplates(CANVAS_TEMPLATES, 'architecture', '', {
    subcategory: 'C4 Modelling',
  });
  assert.equal(subFiltered.length, 1);
  assert.equal(subFiltered[0].id, 'arch-c4-container');

  const favFiltered = filterCanvasTemplates(CANVAS_TEMPLATES, 'favorites', '', {
    favoriteIds: ['data-er-schema', 'eng-uml-sequence'],
  });
  assert.equal(favFiltered.length, 2);

  const recentFiltered = filterCanvasTemplates(CANVAS_TEMPLATES, 'recent', '', {
    recentIds: ['eng-uml-sequence', 'arch-c4-container'],
  });
  assert.deepEqual(
    recentFiltered.map((t) => t.id),
    ['eng-uml-sequence', 'arch-c4-container']
  );
});

test('expandSelectionWithFrameChildren carries unlocked child shapes inside a dragged frame', () => {
  const frame = createExcalidrawElement({
    id: 'f1',
    type: 'frame',
    x: 100,
    y: 100,
    width: 400,
    height: 300,
    frameName: 'VPC',
  });
  const childInside = createExcalidrawElement({
    id: 'n_in',
    type: 'rectangle',
    x: 160,
    y: 160,
    width: 120,
    height: 60,
  });
  const childLocked = createExcalidrawElement({
    id: 'n_lock',
    type: 'rectangle',
    x: 300,
    y: 160,
    width: 120,
    height: 60,
    locked: true,
  });
  const nodeOutside = createExcalidrawElement({
    id: 'n_out',
    type: 'rectangle',
    x: 650,
    y: 160,
    width: 120,
    height: 60,
  });

  const expanded = expandSelectionWithFrameChildren(
    [frame, childInside, childLocked, nodeOutside],
    ['f1']
  );

  assert.ok(expanded.includes('f1'));
  assert.ok(expanded.includes('n_in'));
  assert.ok(!expanded.includes('n_lock'), 'Locked elements should not be moved with container');
  assert.ok(!expanded.includes('n_out'), 'Outside elements should not be moved with container');
});

test('cleanDanglingBindings detaches stale bindings while keeping valid bindings intact', () => {
  const keepA = createExcalidrawElement({
    id: 'a',
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 100,
    height: 50,
  });
  const keepB = createExcalidrawElement({
    id: 'b',
    type: 'rectangle',
    x: 200,
    y: 0,
    width: 100,
    height: 50,
  });
  const arrowIntact = createExcalidrawElement({
    id: 'e_intact',
    type: 'arrow',
    x: 100,
    y: 25,
    width: 100,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    startBinding: { elementId: 'a', focus: 0, gap: 4, port: 'right' },
    endBinding: { elementId: 'b', focus: 0, gap: 4, port: 'left' },
  });
  const arrowDangling = createExcalidrawElement({
    id: 'e_dangle',
    type: 'arrow',
    x: 100,
    y: 25,
    width: 100,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    startBinding: { elementId: 'a', focus: 0, gap: 4, port: 'right' },
    endBinding: { elementId: 'deleted_node', focus: 0, gap: 4, port: 'left' },
  });

  const cleaned = cleanDanglingBindings([keepA, keepB, arrowIntact, arrowDangling]);
  const cIntact = cleaned.find((e) => e.id === 'e_intact')!;
  const cDangle = cleaned.find((e) => e.id === 'e_dangle')!;

  assert.equal(cIntact.startBinding?.elementId, 'a');
  assert.equal(cIntact.endBinding?.elementId, 'b');
  assert.equal(cDangle.startBinding?.elementId, 'a');
  assert.equal(cDangle.endBinding, null);
});

test('cloneElementsWithRemappedBindings preserves internal bindings and drops external bindings on duplication', () => {
  const n1 = createExcalidrawElement({
    id: 'n1',
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 120,
    height: 60,
  });
  const n2 = createExcalidrawElement({
    id: 'n2',
    type: 'rectangle',
    x: 320,
    y: 100,
    width: 120,
    height: 60,
  });
  const internalArrow = createExcalidrawElement({
    id: 'arr_int',
    type: 'arrow',
    x: 220,
    y: 130,
    width: 100,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    startBinding: { elementId: 'n1', focus: 0, gap: 4, port: 'right' },
    endBinding: { elementId: 'n2', focus: 0, gap: 4, port: 'left' },
  });
  const externalArrow = createExcalidrawElement({
    id: 'arr_ext',
    type: 'arrow',
    x: 440,
    y: 130,
    width: 100,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    startBinding: { elementId: 'n2', focus: 0, gap: 4, port: 'right' },
    endBinding: { elementId: 'outside_node', focus: 0, gap: 4, port: 'left' },
  });

  const cloned = cloneElementsWithRemappedBindings([n1, n2, internalArrow, externalArrow], 28, 28, 'dup');
  assert.equal(cloned.length, 4);

  const [c1, c2, cInt, cExt] = cloned;
  assert.notEqual(c1.id, 'n1');
  assert.equal(c1.x, 128);
  assert.equal(cInt.startBinding?.elementId, c1.id);
  assert.equal(cInt.endBinding?.elementId, c2.id);
  assert.equal(cExt.startBinding?.elementId, c2.id);
  assert.equal(cExt.endBinding, null);
});

test('computeTemplatePreviewSummary and computeInitialTemplateViewport return sane metrics', () => {
  const er = CANVAS_TEMPLATES.find((t) => t.id === 'data-er-schema')!;
  const summary = computeTemplatePreviewSummary(er.previewElements);
  assert.equal(summary.frameCount, 1);
  assert.equal(summary.nodeCount, 4);
  assert.equal(summary.connectorCount, 4);

  const vp = computeInitialTemplateViewport(er.previewElements);
  assert.ok(vp.zoom > 0.5 && vp.zoom <= 1);
  assert.ok(Number.isFinite(vp.scrollX) && Number.isFinite(vp.scrollY));
});
