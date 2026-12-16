import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getCursorDistance,
  isHighFiveCollision,
  shouldTriggerHighFive,
  generateHighFiveBurst,
  formatCursorChatBubble,
  HIGH_FIVE_DISTANCE_THRESHOLD,
  HIGH_FIVE_COOLDOWN_MS,
} from './highFiveEngine';

describe('highFiveEngine', () => {
  it('computes euclidean cursor distances accurately', () => {
    const d = getCursorDistance({ x: 0, y: 0 }, { x: 30, y: 40 });
    assert.equal(d, 50);
  });

  it('detects high five collision under threshold and rejects distant cursors', () => {
    // Within default 42px threshold
    assert.equal(isHighFiveCollision({ x: 100, y: 100 }, { x: 120, y: 120 }), true);
    // Beyond threshold
    assert.equal(isHighFiveCollision({ x: 100, y: 100 }, { x: 200, y: 200 }), false);
    // Ignores uninitialized (0, 0) cursors
    assert.equal(isHighFiveCollision({ x: 0, y: 0 }, { x: 10, y: 10 }), false);
  });

  it('enforces high five cooldown properly per peer', () => {
    const peerId = 'peer-123';
    const p1 = { x: 50, y: 50 };
    const p2 = { x: 60, y: 60 };
    const history: Record<string, number> = {};
    const t0 = 100000;

    // First time within proximity -> should trigger
    assert.equal(shouldTriggerHighFive(peerId, p1, p2, history, t0), true);

    // Record fired timestamp
    history[peerId] = t0;

    // Immediate contact within cooldown window -> should NOT trigger
    assert.equal(shouldTriggerHighFive(peerId, p1, p2, history, t0 + 1000), false);

    // After cooldown elapsed (3500ms) -> should trigger again
    assert.equal(shouldTriggerHighFive(peerId, p1, p2, history, t0 + HIGH_FIVE_COOLDOWN_MS + 10), true);
  });

  it('generates celebration particles around center coordinate', () => {
    const burst = generateHighFiveBurst('session-1', 50);
    assert.equal(burst.length, 4);
    assert.ok(burst.some((b) => b.emoji === '🙏'));
    assert.ok(burst.some((b) => b.emoji === '💥'));
    burst.forEach((b) => {
      assert.ok(b.leftPct >= 0 && b.leftPct <= 100);
      assert.ok(typeof b.driftPx === 'number');
    });
  });

  it('formats and truncates cursor chat text correctly', () => {
    assert.equal(formatCursorChatBubble('  Hello team!  '), 'Hello team!');
    const long = 'A'.repeat(200);
    const formatted = formatCursorChatBubble(long, 50);
    assert.equal(formatted.length, 50);
    assert.ok(formatted.endsWith('…'));
  });
});
