import test from 'node:test';
import assert from 'node:assert/strict';
import { History, type Command } from './deckHistory';
import { BUILT_IN_DECK_COMPONENTS } from './deckComponents';

type BoxDoc = { x: number; y: number };

const moveCmd = (dx: number, dy: number): Command<BoxDoc> => ({
  label: 'move',
  apply: (doc) => ({ x: doc.x + dx, y: doc.y + dy }),
  invert: () => moveCmd(-dx, -dy),
});

test('Phase 5: History executes named commands, undo, redo, and clears redo stack on new edit', () => {
  const history = new History<BoxDoc>({ x: 10, y: 20 });
  assert.equal(history.canUndo, false);
  assert.equal(history.undoLabel, null);

  history.run(moveCmd(15, -5));
  assert.deepEqual(history.doc, { x: 25, y: 15 });
  assert.equal(history.undoLabel, 'move');
  assert.equal(history.canUndo, true);
  assert.equal(history.canRedo, false);

  history.undo();
  assert.deepEqual(history.doc, { x: 10, y: 20 });
  assert.equal(history.canRedo, true);
  assert.equal(history.redoLabel, 'move');

  history.redo();
  assert.deepEqual(history.doc, { x: 25, y: 15 });

  history.undo();
  history.run({
    label: 'reset',
    apply: () => ({ x: 0, y: 0 }),
    invert: (before) => ({
      label: 'restore',
      apply: () => before,
      invert: () => ({ label: 'reset', apply: () => ({ x: 0, y: 0 }), invert: () => moveCmd(0, 0) }),
    }),
  });
  assert.deepEqual(history.doc, { x: 0, y: 0 });
  assert.equal(history.canRedo, false);
  assert.equal(history.undoLabel, 'reset');

  history.undo();
  assert.deepEqual(history.doc, { x: 10, y: 20 });
});

test('Phase 5: Photo Collage 2x2 Grid uses Collage category instead of Mockup', () => {
  const collage = BUILT_IN_DECK_COMPONENTS.find((c) => c.id === 'cmp_photo_collage');
  assert.ok(collage);
  assert.equal(collage.category, 'Collage');
});
