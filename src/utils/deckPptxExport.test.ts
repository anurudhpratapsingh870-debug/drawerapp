import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { createDeckCanvasElement as element } from './deckCanvas';
import { createDefaultDeckState, exportDeckToPptxBytes, importPptxBytesToDeck } from './deckEngine';

test('canvas PowerPoint export preserves native objects, stacking order and notes', () => {
  const deck = createDefaultDeckState();
  const slide = deck.slides[0];
  slide.speakerNotes = 'Remember this';
  const src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  slide.elements = [
    element('image', { src, alt: 'A & B', zIndex: 3 }),
    element('text', { text: 'A & B', x: 42, rotation: 15, fontSize: 36, zIndex: 2 }),
    element('shape', { shapeType: 'circle', fill: '#334455', zIndex: 1 }),
    element('text', { hidden: true, text: 'Hidden' }),
  ];
  const bytes = exportDeckToPptxBytes('Test', deck);
  const restored = importPptxBytesToDeck(bytes).slides[0];
  const layers = restored.elements!;
  assert.deepEqual(layers.map(el => el.kind), ['shape', 'text', 'image']);
  assert.equal(layers[0].fill, '#334455');
  assert.equal(layers[1].text, 'A & B');
  assert.equal(layers[1].rotation, 15);
  assert.equal(layers[1].fontSize, 36);
  assert.equal(layers[1].x, 42);
  assert.equal(layers[2].src, src);
  assert.equal(layers[2].alt, 'A & B');
  assert.equal(restored.speakerNotes, 'Remember this');
});

test('custom page dimensions and editable table and chart values survive export', () => {
  const deck = createDefaultDeckState();
  deck.canvasWidth = 1080;
  deck.canvasHeight = 1920;
  deck.slides[0].elements = [
    element('table', { tableData: { headers: ['Team'], rows: [['Design']] } }),
    element('chart', { chartData: { chartType: 'bar', seriesNames: ['Sales'], rows: [{ label: 'June', values: [123] }] } }),
  ];
  const bytes = exportDeckToPptxBytes('Test', deck);
  assert.match(strFromU8(unzipSync(bytes)['ppt/presentation.xml']), /cx="10287000" cy="18288000"/);
  const labels = importPptxBytesToDeck(bytes).slides[0].elements!.map(el => el.text);
  for (const value of ['Team', 'Design', 'Sales', 'June', '123']) assert.ok(labels.includes(value));
});
