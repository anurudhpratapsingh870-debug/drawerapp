import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createEditorialShowcaseDeckState, findOpenCanvasPosition } from './deckCanvas';
import { runDeterministicSlideCritic } from './deckMcpTools';
import { formatNumber } from './deckFormat';
import { canFontBeBold, clampFontWeight } from './deckFonts';

const read = (p: string) => fs.readFileSync(p, 'utf8');

test('P0-1: brand kit cards do not apply border-b to a rounded corner box', () => {
  const src = read('src/components/deck/DeckAssetsDrawer.tsx');
  assert.ok(!/rounded-\[7px\][^"]*border-b border-\[var\(--velum-border\)\]/.test(src));
});

test('P0-2: rotation field uses icon prefix instead of duplicate degree sign', () => {
  const src = read('src/components/deck/DeckObjectInspector.tsx');
  assert.ok(!src.includes('label="°"'));
  assert.ok(src.includes('ariaLabel="Rotation degrees"'));
});

test('P0-3: ScrubbableNumberField normalizes -0/-0.0 via formatNumber', () => {
  const src = read('src/components/deck/controls/ScrubbableNumberField.tsx');
  assert.ok(src.includes('formatNumber(v, decimals)'));
  assert.equal(formatNumber(-0.02, 1), '0');
  assert.equal(formatNumber(-0, 0), '0');
});

test('P0-4: dark-mode color-scheme set and inspector uses Radix Checkbox instead of native checkboxes', () => {
  const css = read('src/index.css');
  assert.ok(css.includes('color-scheme: light'));
  assert.ok(css.includes('color-scheme: dark'));
  const insp = read('src/components/deck/DeckObjectInspector.tsx');
  assert.equal(/type="checkbox"/.test(insp), false, 'Expected zero native checkboxes in DeckObjectInspector');
});

test('P0-5: swatch-ring token applied to dark swatches and toolbar text-color bar', () => {
  const css = read('src/index.css');
  assert.ok(css.includes('--swatch-ring'));
  const tb = read('src/components/deck/DeckCanvaToolbar.tsx');
  assert.ok(tb.includes('--swatch-ring'));
  const picker = read('src/components/ui/ColorSwatchPicker.tsx');
  assert.ok(picker.includes('--swatch-ring'));
});

test('P0-6: Instrument Serif disables faux-bold and defaults heading preset to weight 400', () => {
  assert.equal(canFontBeBold('Instrument Serif'), false);
  assert.equal(clampFontWeight('Instrument Serif', 700), 400);
  const assets = read('src/components/deck/DeckAssetsDrawer.tsx');
  assert.ok(!/text: 'Add a heading',[\s\S]{0,140}fontWeight: 700/.test(assets));
  const insp = read('src/components/deck/DeckObjectInspector.tsx');
  assert.ok(insp.includes('canFontBeBold(selectedElement.fontFamily)'));
});

test('P0-7: Hollow effect tile uses WebkitTextFillColor transparent with visible var(--velum-ink) stroke', () => {
  const insp = read('src/components/deck/DeckObjectInspector.tsx');
  assert.ok(!insp.includes("WebkitTextStroke: '1.2px currentColor'"));
  assert.ok(insp.includes("WebkitTextStroke: '1.25px var(--velum-ink)'"));
});

test('P0-8: new heading placed via findOpenCanvasPosition avoids overlapping Opening night hero', () => {
  const state = createEditorialShowcaseDeckState();
  const slide1 = state.slides[0];
  const w = 420;
  const h = 76;
  const pos = findOpenCanvasPosition(slide1.elements || [], w, h, 1280, 720, {
    x: Math.round((1280 - w) / 2),
    y: 48,
  });
  const hero = (slide1.elements || []).find((e) => (e.text || '').includes('Form in'));
  assert.ok(hero, 'Opening night hero text should exist');
  const overlapsHero =
    pos.x < hero.x + hero.width &&
    pos.x + w > hero.x &&
    pos.y < hero.y + hero.height &&
    pos.y + h > hero.y;
  assert.equal(overlapsHero, false, `Heading (${pos.x},${pos.y}) overlapped hero (${hero.x},${hero.y},${hero.width}x${hero.height})`);
});

test('P0-9: Slide critic uses readable layer names, deduplicates unordered pairs, and returns elementIds', () => {
  const state = createEditorialShowcaseDeckState();
  const slide = {
    ...state.slides[0],
    elements: [
      { id: 'img1', kind: 'image' as const, x: 100, y: 100, width: 300, height: 200, zIndex: 1, alt: 'Poppy photo' },
      { id: 'txt1', kind: 'text' as const, x: 120, y: 120, width: 260, height: 120, zIndex: 2, text: 'Gallery title', fontSize: 36 },
    ],
  };
  const report = runDeterministicSlideCritic(slide, 1280, 720);
  const overlaps = report.issues.filter((i) => i.code === 'overlap');
  assert.equal(overlaps.length, 1, 'Expected exactly one deduplicated overlap issue');
  assert.ok(!overlaps[0].message.includes('"image"'));
  assert.ok(!overlaps[0].message.includes('"text"'));
  assert.ok(overlaps[0].message.includes('Poppy photo'));
  assert.ok(overlaps[0].message.includes('Gallery title'));
  assert.deepEqual(overlaps[0].elementIds, ['img1', 'txt1']);
});

test('P0-10 & P0-11: status bar has overflow menu and mobile exposes Undo/Redo/Present', () => {
  const app = read('src/components/deck/DeckStudioApp.tsx');
  assert.ok(app.includes('deck-status-overflow-btn'));
  assert.ok(app.includes('deck-more-present-btn'));
  assert.ok(!/hidden lg:inline-flex items-center gap-0\.5[\s\S]{0,160}deck-undo-btn/.test(app));
});
