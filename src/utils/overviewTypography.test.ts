import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSpecimenMetrics, OVERVIEW_SPECIMEN_PRESETS } from './overviewTypography';

test('computeSpecimenMetrics calculates glyph count, word count, and balanced scale steps', () => {
  const shortPhrase = computeSpecimenMetrics('Spatial Clarity');
  assert.equal(shortPhrase.glyphCount, 15);
  assert.equal(shortPhrase.wordCount, 2);
  assert.equal(shortPhrase.displaySizePx, 44);
  assert.equal(shortPhrase.cursiveSizePx, 49);

  const longPhrase = computeSpecimenMetrics('Architectural precision meets fluid cursive expression');
  assert.equal(longPhrase.wordCount, 6);
  assert.equal(longPhrase.displaySizePx, 28);
  assert.ok(longPhrase.captionSizePx >= 12);
});

test('computeSpecimenMetrics handles blank or whitespace-only input safely', () => {
  const empty = computeSpecimenMetrics('   ');
  assert.equal(empty.glyphCount, 0);
  assert.equal(empty.wordCount, 0);
  assert.equal(empty.scaleRatioLabel, '1 : 1.618');
  assert.ok(OVERVIEW_SPECIMEN_PRESETS.length >= 4);
});
