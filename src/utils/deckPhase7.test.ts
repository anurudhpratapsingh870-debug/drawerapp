import assert from 'node:assert/strict';
import test from 'node:test';
import { createBlankDeckState, createDeckCanvasElement } from './deckCanvas';
import { buildRehearsalPacingReport, getPresenterChannelName } from './deckPresenterSync';
import { computeDeckVersionDiff } from './deckVersionDiff';

test('getPresenterChannelName scopes BroadcastChannel cleanly by deckId', () => {
  assert.equal(getPresenterChannelName('deck_abc'), 'calque_deck_presenter_deck_abc');
});

test('buildRehearsalPacingReport flags over-time and under-time slides with accurate WPM', () => {
  const report = buildRehearsalPacingReport([
    { slideId: 's1', title: 'Intro', actualSec: 40, targetSec: 20, noteWords: 80 },
    { slideId: 's2', title: 'Deep Dive', actualSec: 5, targetSec: 20, noteWords: 20 },
    { slideId: 's3', title: 'Close', actualSec: 15, targetSec: 20, noteWords: 30 },
  ]);
  assert.equal(report.totalActualSec, 60);
  assert.equal(report.totalTargetSec, 60);
  assert.equal(report.overUnderSec, 0);
  assert.equal(report.avgWpm, 130);
  assert.deepEqual(
    report.flaggedSlides.map((f) => `${f.slideId}:${f.status}`),
    ['s1:over', 's2:under']
  );
});

test('computeDeckVersionDiff reports added/removed/modified slides and word deltas', () => {
  const before = createBlankDeckState('Pitch v1');
  const after = structuredClone(before);
  after.slides[0].title = 'Updated Pitch Title Here';
  after.slides[0].elements = [
    ...(after.slides[0].elements || []),
    createDeckCanvasElement('text', { x: 40, y: 40, width: 300, height: 60, text: 'Extra note words' }),
  ];
  after.slides.push({
    ...structuredClone(before.slides[0]),
    id: 'sl_added_2',
    title: 'Second slide',
  });

  const diff = computeDeckVersionDiff(before, after);
  assert.equal(diff.addedSlides, 1);
  assert.equal(diff.removedSlides, 0);
  assert.equal(diff.modifiedSlides, 1);
  assert.ok(diff.totalWordDelta > 0);
});
