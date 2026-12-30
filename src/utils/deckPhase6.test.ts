import assert from 'node:assert/strict';
import test from 'node:test';
import { computeDuckedMusicGain, generateDeterministicWaveformPeaks } from './deckAudioWaveform';
import { createBlankDeckState, createDeckCanvasElement } from './deckCanvas';
import { buildVectorPrintPdfHtml } from './deckPrintPdf';

test('buildVectorPrintPdfHtml emits selectable-text landscape HTML with crop marks and notes', () => {
  const deck = createBlankDeckState('Annual Report');
  deck.slides[0].speakerNotes = 'Opening executive summary notes.';
  deck.slides[0].elements = [
    createDeckCanvasElement('text', {
      x: 80,
      y: 80,
      width: 500,
      height: 80,
      text: 'Revenue grew 42% YoY',
      fontSize: 40,
      fontWeight: 700,
    }),
  ];

  const html = buildVectorPrintPdfHtml(deck, {
    title: 'Annual Report',
    includeNotes: true,
    showCropMarks: true,
    bleedMm: 4,
  });

  assert.ok(html.includes('@page { size: landscape; margin: 0; }'));
  assert.ok(html.includes('Revenue grew 42% YoY'));
  assert.ok(html.includes('crop-mark tl'));
  assert.ok(html.includes('padding:4mm'));
  assert.ok(html.includes('Opening executive summary notes.'));
});

test('generateDeterministicWaveformPeaks is stable and bounded between 0.12 and 1', () => {
  const a = generateDeterministicWaveformPeaks('track-ambient', 36);
  const b = generateDeterministicWaveformPeaks('track-ambient', 36);
  const c = generateDeterministicWaveformPeaks('track-other', 36);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a.length, 36);
  assert.ok(a.every((p) => p >= 0.12 && p <= 1));
});

test('computeDuckedMusicGain smoothly ducks music under active narration', () => {
  assert.equal(computeDuckedMusicGain(0.8, false), 0.8);
  assert.equal(computeDuckedMusicGain(0.8, true, 0.25), 0.2);
  assert.equal(computeDuckedMusicGain(1.5, true, 0.25), 0.25);
});
