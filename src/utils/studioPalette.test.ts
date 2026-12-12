import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASIC_FLOWCHART_SHAPES,
  C4_CLOUD_CATALOG,
  CANVAS_TINT_OPTIONS,
  COLOR_DOT_FILLS,
  COLOR_DOT_STROKES,
  CONNECTOR_CATALOG_ITEMS,
  QUICK_STYLE_PRESETS,
  buildQuickStylePatch,
  createArchitectureCardElement,
  createBasicLibraryElement,
  createConnectorPresetElement,
} from './studioPalette';
import { CANVAS_TEMPLATES, instantiateCanvasTemplate } from './canvasTemplates';

test('curated 8-color Quick Style presets cover all 8 harmonious pairs in light & dark modes', () => {
  assert.equal(QUICK_STYLE_PRESETS.length, 8);
  assert.equal(COLOR_DOT_STROKES.length, 12);
  assert.equal(COLOR_DOT_FILLS.length, 12);
  assert.equal(CANVAS_TINT_OPTIONS.length, 6);

  for (const preset of QUICK_STYLE_PRESETS) {
    const lightPatch = buildQuickStylePatch(preset, 'light');
    const darkPatch = buildQuickStylePatch(preset, 'dark');
    assert.ok(lightPatch.backgroundColor);
    assert.ok(lightPatch.strokeColor);
    assert.ok(lightPatch.textColor);
    assert.equal(lightPatch.fillStyle, 'solid');
    assert.ok(darkPatch.backgroundColor);
    assert.ok(darkPatch.strokeColor);
    assert.ok(darkPatch.textColor);
  }
});

test('basic, connector, and C4/Cloud catalogs generate valid centered canvas elements', () => {
  assert.equal(BASIC_FLOWCHART_SHAPES.length, 9);
  assert.equal(CONNECTOR_CATALOG_ITEMS.length, 5);
  assert.equal(C4_CLOUD_CATALOG.length, 12);

  const db = createBasicLibraryElement(
    BASIC_FLOWCHART_SHAPES.find((s) => s.id === 'database-cylinder')!,
    { x: 400, y: 300 },
    'light'
  );
  assert.equal(db.type, 'rectangle');
  assert.equal(db.shapeVariant, 'cylinder');
  assert.equal(db.x, 400 - db.width / 2);
  assert.equal(db.y, 300 - db.height / 2);

  const twoWay = createConnectorPresetElement(
    CONNECTOR_CATALOG_ITEMS.find((c) => c.id === 'conn-bidirectional')!,
    { x: 500, y: 250 },
    'light'
  );
  assert.equal(twoWay.type, 'arrow');
  assert.equal(twoWay.startArrowhead, 'arrow');
  assert.equal(twoWay.endArrowhead, 'arrow');

  const animated = createConnectorPresetElement(
    CONNECTOR_CATALOG_ITEMS.find((c) => c.id === 'conn-animated-flow')!,
    { x: 500, y: 250 },
    'dark'
  );
  assert.equal(animated.animatedFlow, true);
  assert.equal(animated.arrowRouting, 'elbow');

  const pgCard = createArchitectureCardElement(
    C4_CLOUD_CATALOG.find((c) => c.id === 'c4-postgres')!,
    { x: 600, y: 400 },
    'light'
  );
  assert.equal(pgCard.iconKey, 'postgres');
  assert.equal(pgCard.text, 'PostgreSQL DB');
  assert.equal(pgCard.subtitle, 'Primary · Read Replicas');
});

test('Template gallery includes Agile Sprint Retrospective Board and Product Impact vs. Effort 2x2 Matrix', () => {
  const retro = CANVAS_TEMPLATES.find((t) => t.id === 'plan-sprint-retro');
  const matrix = CANVAS_TEMPLATES.find((t) => t.id === 'plan-impact-effort');
  assert.ok(retro, 'Expected plan-sprint-retro template');
  assert.ok(matrix, 'Expected plan-impact-effort template');

  const retroInst = instantiateCanvasTemplate('plan-sprint-retro');
  const matrixInst = instantiateCanvasTemplate('plan-impact-effort');

  assert.equal(retroInst.elements.filter((e) => e.type === 'frame').length, 3);
  assert.equal(retroInst.elements.filter((e) => e.type === 'sticky').length, 6);
  assert.equal(matrixInst.elements.filter((e) => e.type === 'frame').length, 4);
  assert.equal(matrixInst.elements.filter((e) => e.type === 'sticky').length, 6);
});
