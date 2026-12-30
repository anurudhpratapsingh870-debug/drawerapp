import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateSafeFormula } from './deckFormula';

test('evaluateSafeFormula evaluates SUM, AVG, MIN, MAX, PCT, and CAGR accurately', () => {
  assert.equal(evaluateSafeFormula('=SUM(10, 20, 30)'), 60);
  assert.equal(evaluateSafeFormula('=AVG(10, 20, 30)'), 20);
  assert.equal(evaluateSafeFormula('=MIN(14, 3, 29)'), 3);
  assert.equal(evaluateSafeFormula('=MAX(14, 3, 29)'), 29);
  assert.equal(evaluateSafeFormula('=PCT(25, 200)'), 12.5);
  assert.equal(evaluateSafeFormula('=CAGR(100, 121, 2)'), 10);
});

test('evaluateSafeFormula supports safe arithmetic, row references, and rejects unsafe expressions', () => {
  assert.equal(evaluateSafeFormula('=(10 + 5) * 2 - 4'), 26);
  assert.equal(evaluateSafeFormula('=Q1 + Q2', { Q1: 120, Q2: 80 }), 200);
  assert.equal(evaluateSafeFormula('42.5'), 42.5);
  assert.equal(evaluateSafeFormula('=process.exit(1)'), null);
  assert.equal(evaluateSafeFormula('=10/0'), null);
});
