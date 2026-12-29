import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBlankDeckState,
  createDeckCanvasElement,
  evaluateElementMotionAtTime,
  resizeDeckStateMagic,
  sampleDeckPosition,
  type DeckPositionKeyframe,
} from './deckCanvas';

const points: DeckPositionKeyframe[] = [
  { timeSec: 2, offsetX: 100, offsetY: -50, easing: 'linear' },
  { timeSec: 3, offsetX: 0, offsetY: 50, easing: 'hold' },
  { timeSec: 5, offsetX: 200, offsetY: 50, easing: 'smooth' },
];

test('position keys start at the implicit origin, honor incoming easing and persist at the end', () => {
  assert.deepEqual(sampleDeckPosition([], 1), { offsetX: 0, offsetY: 0 });
  assert.deepEqual(sampleDeckPosition(points, 1), { offsetX: 50, offsetY: -25 });
  assert.deepEqual(sampleDeckPosition(points, 2.9), { offsetX: 100, offsetY: -50 });
  assert.deepEqual(sampleDeckPosition(points, 3), { offsetX: 0, offsetY: 50 });
  assert.equal(sampleDeckPosition(points, 3.5).offsetX, 31.25);
  assert.equal(sampleDeckPosition(points, 8).offsetX, 200);
  assert.equal(sampleDeckPosition([{ ...points[0], easing: 'out' }], 1).offsetX, 87.5);
  assert.equal(sampleDeckPosition([{ ...points[0], timeSec: 0 }], 0).offsetX, 100);
});

test('timeline and video evaluation combine authored movement with entrance and visibility', () => {
  const layer = createDeckCanvasElement('shape', {
    motionPath: points,
    animation: { enter: 'rise', order: 1, durationMs: 1000, delayMs: 0, startSec: 1, endSec: 4 },
  });
  assert.equal(evaluateElementMotionAtTime(layer, 5, 0).visible, false);
  const frame = evaluateElementMotionAtTime(layer, 5, 1.5);
  assert.equal(frame.offsetX, 75);
  assert.equal(frame.offsetY, -31.5);
  assert.equal(evaluateElementMotionAtTime(layer, 5, 4.1).visible, false);
});

test('resizing a presentation scales relative movement without changing timing or the source', () => {
  const deck = createBlankDeckState();
  deck.slides[0].elements![0].motionPath = points;
  const resized = resizeDeckStateMagic(deck, 640, 360);
  assert.deepEqual(resized.slides[0].elements![0].motionPath![0], {
    timeSec: 2, offsetX: 50, offsetY: -25, easing: 'linear',
  });
  assert.equal(points[0].offsetX, 100);
});
