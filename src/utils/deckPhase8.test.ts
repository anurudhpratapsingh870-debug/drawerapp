import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auditDeckAccessibility,
  computeSlideReadingOrder,
  exportDeckAccessibleMarkdown,
} from './deckA11yAudit';
import { createBlankDeckState, createDeckCanvasElement } from './deckCanvas';

test('computeSlideReadingOrder sorts top-to-bottom, left-to-right across visual rows', () => {
  const deck = createBlankDeckState('Order Test');
  const sl = deck.slides[0];
  sl.elements = [
    createDeckCanvasElement('text', { x: 600, y: 20, width: 200, height: 40, text: 'Top Right' }),
    createDeckCanvasElement('text', { x: 60, y: 200, width: 200, height: 40, text: 'Row 2' }),
    createDeckCanvasElement('text', { x: 60, y: 24, width: 200, height: 40, text: 'Top Left' }),
  ];
  const ordered = computeSlideReadingOrder(sl);
  assert.deepEqual(
    ordered.map((e) => e.text),
    ['Top Left', 'Top Right', 'Row 2']
  );
});

test('auditDeckAccessibility catches contrast, projector font-size floor, and missing alt text', () => {
  const deck = createBlankDeckState('A11y Test');
  const sl = deck.slides[0];
  sl.backgroundColor = '#ffffff';
  sl.elements = [
    createDeckCanvasElement('text', { x: 40, y: 40, width: 300, height: 40, text: 'Tiny muted', fontSize: 10, color: '#e5e7eb' }),
    createDeckCanvasElement('image', { x: 40, y: 120, width: 200, height: 150, src: '/deck-media/poppy.webp', alt: '' }),
  ];
  const audit = auditDeckAccessibility(deck);
  assert.ok(audit.score < 100);
  const rules = new Set(audit.issues.map((i) => i.rule));
  assert.ok(rules.has('font-size'));
  assert.ok(rules.has('contrast'));
  assert.ok(rules.has('missing-alt'));
});

test('exportDeckAccessibleMarkdown emits heading, ordered text, image alt, and speaker notes', () => {
  const deck = createBlankDeckState('Markdown A11y');
  const sl = deck.slides[0];
  sl.title = 'Launch Plan';
  sl.speakerNotes = 'Highlight Q2 milestone.';
  sl.elements = [
    createDeckCanvasElement('text', { x: 60, y: 60, width: 400, height: 50, text: 'Key launch deliverable' }),
    createDeckCanvasElement('image', { x: 60, y: 160, width: 200, height: 120, src: '/deck-media/poppy.webp', alt: 'Botanical poppy photo' }),
  ];
  const md = exportDeckAccessibleMarkdown(deck);
  assert.ok(md.includes('## Slide 1: Launch Plan'));
  assert.ok(md.includes('Key launch deliverable'));
  assert.ok(md.includes('[Image: Botanical poppy photo]'));
  assert.ok(md.includes('> Notes: Highlight Q2 milestone.'));
});
