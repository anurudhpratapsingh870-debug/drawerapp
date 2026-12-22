import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TOAST_DURATION_MS,
  MAX_VISIBLE_TOASTS,
  SOUND_PRESETS,
  computeFloatingPanelPlacement,
  computeIndicatorMetrics,
  computePointerGlare,
  enqueueToast,
  markToastExiting,
  removeToastById,
} from './uiMotionEngine';

test('computeIndicatorMetrics computes container-relative coordinates including scroll offsets', () => {
  const hidden = computeIndicatorMetrics(null, null);
  assert.equal(hidden.visible, false);

  const metrics = computeIndicatorMetrics(
    { left: 100, top: 40, width: 420, height: 36 },
    { left: 215.5, top: 44, width: 92.25, height: 28 },
    { left: 12, top: 0 }
  );
  assert.equal(metrics.visible, true);
  assert.equal(metrics.left, 127.5);
  assert.equal(metrics.top, 4);
  assert.equal(metrics.width, 92.25);
  assert.equal(metrics.height, 28);
});

test('computeFloatingPanelPlacement keeps panel inside viewport and flips near bottom edge', () => {
  const below = computeFloatingPanelPlacement(
    { left: 40, top: 100, width: 120, height: 32 },
    { width: 240, height: 180 },
    { width: 1280, height: 800 },
    { preferredSide: 'bottom', align: 'start' }
  );
  assert.equal(below.side, 'bottom');
  assert.equal(below.flipped, false);
  assert.equal(below.top, 140);
  assert.equal(below.left, 40);

  const flippedUp = computeFloatingPanelPlacement(
    { left: 1120, top: 720, width: 120, height: 32 },
    { width: 260, height: 220 },
    { width: 1280, height: 800 },
    { preferredSide: 'bottom', align: 'end' }
  );
  assert.equal(flippedUp.side, 'top');
  assert.equal(flippedUp.flipped, true);
  assert.equal(flippedUp.top, 492);
  assert.equal(flippedUp.left, 980);
});

test('computeFloatingPanelPlacement clamps center-aligned overflow near left/right bounds', () => {
  const placed = computeFloatingPanelPlacement(
    { left: 4, top: 60, width: 28, height: 28 },
    { width: 220, height: 120 },
    { width: 390, height: 844 },
    { preferredSide: 'bottom', align: 'center', marginPx: 12 }
  );
  assert.equal(placed.left, 12);
  assert.equal(placed.side, 'bottom');
});

test('toast queue caps visible stack, marks exiting, and dismisses cleanly', () => {
  let list: ReturnType<typeof enqueueToast>['list'] = [];
  for (let i = 1; i <= 6; i++) {
    list = enqueueToast(
      list,
      { id: `t${i}`, title: `Notice ${i}`, tone: i % 2 === 0 ? 'success' : 'default' },
      1000 + i
    ).list;
  }

  assert.equal(list.length, MAX_VISIBLE_TOASTS);
  assert.deepEqual(
    list.map((t) => t.id),
    ['t3', 't4', 't5', 't6']
  );
  assert.equal(list[0].durationMs, DEFAULT_TOAST_DURATION_MS);

  const deduped = enqueueToast(list, { id: 't4', title: 'Updated Notice 4', durationMs: 90000 }, 2000).list;
  assert.equal(deduped.length, MAX_VISIBLE_TOASTS);
  assert.equal(deduped[deduped.length - 1].title, 'Updated Notice 4');
  assert.equal(deduped[deduped.length - 1].durationMs, 15000);

  const exiting = markToastExiting(deduped, 't4');
  assert.equal(exiting.find((t) => t.id === 't4')?.exiting, true);

  const removed = removeToastById(exiting, 't4');
  assert.equal(removed.some((t) => t.id === 't4'), false);
});

test('computePointerGlare clamps percentage coordinates within card bounds', () => {
  const inactive = computePointerGlare(10, 10, null);
  assert.equal(inactive.active, false);

  const mid = computePointerGlare(150, 100, { left: 100, top: 50, width: 200, height: 100 });
  assert.equal(mid.active, true);
  assert.equal(mid.gx, '25%');
  assert.equal(mid.gy, '50%');

  const clamped = computePointerGlare(999, -20, { left: 100, top: 50, width: 200, height: 100 });
  assert.equal(clamped.gx, '100%');
  assert.equal(clamped.gy, '0%');
});

test('SOUND_PRESETS defines valid finite envelopes for all interactive kinds', () => {
  for (const [kind, steps] of Object.entries(SOUND_PRESETS)) {
    assert.ok(steps.length >= 1, `${kind} should contain at least 1 tone step`);
    for (const step of steps) {
      assert.ok(step.startFreq > 0 && step.endFreq > 0);
      assert.ok(step.durationSec > 0 && step.gain > 0 && step.gain <= 0.1);
      assert.ok(step.delaySec >= 0);
    }
  }
});
