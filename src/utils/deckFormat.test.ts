import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNumber,
  freeSpot,
  getReadableElementName,
  getVisibleElementBounds,
  shortcutLabel,
} from './deckFormat';
import { canFontBeBold, clampFontWeight, getFontAvailableWeights } from './deckFonts';

test('formatNumber never emits -0 or -0.0', () => {
  assert.equal(formatNumber(-0, 0), '0');
  assert.equal(formatNumber(-0.004, 2), '0');
  assert.equal(formatNumber(-0.02, 1), '0');
  assert.equal(formatNumber(-0.02, 2), '-0.02');
  assert.equal(formatNumber(0, 2), '0');
  assert.equal(formatNumber(1.15, 2), '1.15');
  assert.equal(formatNumber(1.1, 2), '1.1');
});

test('shortcutLabel formats platform-correct labels', () => {
  assert.equal(shortcutLabel({ alt: true, key: 'j' }, false), 'Alt+J');
  assert.equal(shortcutLabel({ alt: true, key: 'j' }, true), '⌥J');
  assert.equal(shortcutLabel({ mod: true, key: 'z' }, false), 'Ctrl+Z');
  assert.equal(shortcutLabel({ mod: true, shift: true, key: 'z' }, true), '⌘⇧Z');
});

test('font weight capability guard prevents faux-bold Instrument Serif', () => {
  assert.deepEqual(getFontAvailableWeights('Instrument Serif'), [400]);
  assert.equal(canFontBeBold('Instrument Serif'), false);
  assert.equal(clampFontWeight('Instrument Serif', 700), 400);
  assert.equal(canFontBeBold('Anton'), false);
  assert.equal(clampFontWeight('Anton', 700), 400);
  assert.equal(canFontBeBold('DM Sans'), true);
  assert.equal(clampFontWeight('DM Sans', 700), 700);
});

test('freeSpot places new heading clear of existing Opening night hero headline and butterfly', () => {
  const page = { x: 0, y: 0, w: 1280, h: 720 };
  const taken = [
    { x: 64, y: 120, w: 560, h: 280 }, // "Form in motion." hero title
    { x: 680, y: 80, w: 520, h: 420 }, // butterfly image
  ];
  const spot = freeSpot({ w: 420, h: 88 }, page, taken, 64, 16);
  const hitsAny = taken.some(
    (t) =>
      spot.x < t.x + t.w + 16 &&
      spot.x + spot.w + 16 > t.x &&
      spot.y < t.y + t.h + 16 &&
      spot.y + spot.h + 16 > t.y
  );
  assert.equal(hitsAny, false, `Expected clear spot, got ${JSON.stringify(spot)}`);
});

test('freeSpot falls back to center when page is completely full', () => {
  const page = { x: 0, y: 0, w: 1280, h: 720 };
  const taken = [{ x: 0, y: 0, w: 1280, h: 720 }];
  const spot = freeSpot({ w: 200, h: 100 }, page, taken, 64, 16);
  assert.deepEqual(spot, { x: 540, y: 310, w: 200, h: 100 });
});

test('getReadableElementName never emits bare kind labels like "image" or "text"', () => {
  assert.equal(getReadableElementName({ kind: 'image', alt: 'Swallowtail butterfly' }), 'Swallowtail butterfly');
  assert.equal(getReadableElementName({ kind: 'image' }), 'Image');
  assert.equal(getReadableElementName({ kind: 'text', text: 'Form in motion.' }), 'Form in motion.');
  assert.equal(getReadableElementName({ kind: 'text', name: 'Hero title', text: 'Form in motion.' }), 'Hero title');
  assert.equal(getReadableElementName({ kind: 'chart', chartData: { title: 'Visitor flow' } }), 'Visitor flow');
});

test('getVisibleElementBounds trims trailing empty width on sparse left-aligned heading', () => {
  const bounds = getVisibleElementBounds({
    kind: 'text',
    x: 100,
    y: 100,
    width: 760,
    height: 120,
    text: 'Hi',
    fontSize: 48,
    align: 'left',
  });
  assert.ok(bounds.w < 100, `Expected compact glyph width, got ${bounds.w}`);
});
