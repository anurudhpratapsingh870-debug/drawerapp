import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeckCanvasElement } from './deckCanvas';
import {
  applyAutoLayoutToElements,
  computeSpacingMeasurementChips,
  reflowSmartGrid,
} from './deckAutoLayout';
import { DECK_DIAGRAM_CATALOG, buildDeckDiagramElements } from './deckDiagrams';

test('applyAutoLayoutToElements arranges elements horizontally and vertically with uniform gaps', () => {
  const a = createDeckCanvasElement('shape', { x: 10, y: 20, width: 100, height: 60 });
  const b = createDeckCanvasElement('shape', { x: 300, y: 50, width: 120, height: 80 });
  const laid = applyAutoLayoutToElements([a, b], [a.id, b.id], {
    direction: 'row',
    gap: 24,
    padding: 10,
    align: 'center',
    originX: 100,
    originY: 100,
    containerHeight: 100,
  });
  assert.equal(laid[0].x, 110);
  assert.equal(laid[1].x, 234); // 110 + 100 + 24
  assert.equal(laid[0].y, 120); // 100 + (100-60)/2
  assert.equal(laid[1].y, 110); // 100 + (100-80)/2
});

test('reflowSmartGrid sizes 4 cards into an even 2x2 layout', () => {
  const cards = [0, 1, 2, 3].map(() => createDeckCanvasElement('shape', { x: 0, y: 0, width: 100, height: 100 }));
  const grid = reflowSmartGrid(cards, cards.map((c) => c.id), { x: 40, y: 60, width: 820, height: 420 }, 2, 20);
  assert.equal(grid[0].width, 400);
  assert.equal(grid[0].height, 200);
  assert.equal(grid[1].x, 460);
  assert.equal(grid[2].y, 280);
});

test('computeSpacingMeasurementChips reports exact horizontal and vertical gaps', () => {
  const active = createDeckCanvasElement('shape', { x: 200, y: 200, width: 100, height: 100 });
  const left = createDeckCanvasElement('shape', { x: 60, y: 210, width: 100, height: 80 });
  const above = createDeckCanvasElement('shape', { x: 210, y: 80, width: 80, height: 90 });
  const chips = computeSpacingMeasurementChips(active, [left, above]);
  assert.equal(chips.length, 2);
  assert.ok(chips.some((c) => c.orientation === 'horizontal' && c.px === 40));
  assert.ok(chips.some((c) => c.orientation === 'vertical' && c.px === 30));
});

test('DECK_DIAGRAM_CATALOG includes 14 editable smart diagrams', () => {
  assert.equal(DECK_DIAGRAM_CATALOG.length, 14);
  for (const meta of DECK_DIAGRAM_CATALOG) {
    const els = buildDeckDiagramElements(meta.id, 1280, 720, 10);
    assert.ok(els.length >= 4, `${meta.id} should emit >= 4 elements`);
  }
});
