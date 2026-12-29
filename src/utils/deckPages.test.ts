import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankDeckState } from './deckCanvas';
import { selectDeckPages } from './deckPages';

const base = createBlankDeckState().slides[0];
const slides = [1, 2, 3, 4, 5].map(n => ({ ...base, id: String(n), hidden: n === 2 }));

test('page selector respects explicit order, deduplicates, and preserves the source deck', () => {
  const selected = selectDeckPages(slides, 'range', '5, 1–3, 2, 4');
  assert.deepEqual(selected.slides.map(s => s.id), ['5', '1', '2', '3', '4']);
  assert.equal(selected.slides[2].hidden, false);
  assert.equal(slides[1].hidden, true);
  assert.deepEqual(selectDeckPages(slides, 'all', '').numbers, [1, 3, 4, 5]);
  assert.deepEqual(selectDeckPages(slides, 'current', '', 1).numbers, [2]);
  assert.equal(selectDeckPages(slides, 'all', '', 0, true).slides.length, 5);
});

test('page selector rejects incomplete, reversed, empty and out-of-range values', () => {
  for (const range of ['', '2-', '3-1', '0', '3,', '1,6', '2.5', '1-999999999']) {
    const result = selectDeckPages(slides, 'range', range);
    assert.ok(result.error);
    assert.equal(result.slides.length, 0);
  }
});
