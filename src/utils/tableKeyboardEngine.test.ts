import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNextTableCellLocation } from './tableKeyboardEngine';

test('Tab advances to the adjacent column within the same row', () => {
  const next = computeNextTableCellLocation({ row: 0, col: 0 }, 3, 3, 'next');
  assert.deepEqual(next, { row: 0, col: 1 });
});

test('Tab at the end of a row wraps to column 0 of the next row', () => {
  const next = computeNextTableCellLocation({ row: 0, col: 2 }, 3, 3, 'next');
  assert.deepEqual(next, { row: 1, col: 0 });
});

test('Tab at the very last cell of the table triggers auto-row expansion', () => {
  const next = computeNextTableCellLocation({ row: 2, col: 2 }, 3, 3, 'next');
  assert.deepEqual(next, { row: 3, col: 0, autoAddedRow: true });
});

test('Shift+Tab moves backward across columns and rows', () => {
  const prev1 = computeNextTableCellLocation({ row: 1, col: 1 }, 3, 3, 'prev');
  assert.deepEqual(prev1, { row: 1, col: 0 });

  const prevWrap = computeNextTableCellLocation({ row: 1, col: 0 }, 3, 3, 'prev');
  assert.deepEqual(prevWrap, { row: 0, col: 2 });

  const prevStart = computeNextTableCellLocation({ row: 0, col: 0 }, 3, 3, 'prev');
  assert.deepEqual(prevStart, { row: 0, col: 0 });
});

test('Enter advances downward and triggers auto-expansion at bottom row', () => {
  const down = computeNextTableCellLocation({ row: 1, col: 1 }, 3, 3, 'down');
  assert.deepEqual(down, { row: 2, col: 1 });

  const downBottom = computeNextTableCellLocation({ row: 2, col: 1 }, 3, 3, 'down');
  assert.deepEqual(downBottom, { row: 3, col: 1, autoAddedRow: true });
});

test('Shift+Enter advances upward', () => {
  const up = computeNextTableCellLocation({ row: 2, col: 1 }, 3, 3, 'up');
  assert.deepEqual(up, { row: 1, col: 1 });

  const upTop = computeNextTableCellLocation({ row: 0, col: 1 }, 3, 3, 'up');
  assert.deepEqual(upTop, { row: 0, col: 1 });
});
