import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSnapshotDiff, mutateMarkdownTable } from './markdownTableUtils.ts';

test('mutateMarkdownTable adds/removes rows and cols while preserving surrounding prose and other tables', () => {
  const md = [
    '# Spec',
    '',
    '| Name | Owner |',
    '| --- | --- |',
    '| API | Core |',
    '',
    'Middle note.',
    '',
    '| Key | Val |',
    '| --- | --- |',
    '| foo | bar |',
  ].join('\n');

  const withRow = mutateMarkdownTable(md, 0, 'add-row');
  assert.ok(withRow.includes('| New item | — |'));
  assert.ok(withRow.includes('| foo | bar |'));
  assert.ok(withRow.includes('Middle note.'));

  const removedRow = mutateMarkdownTable(withRow, 0, 'remove-row');
  assert.ok(!removedRow.includes('| New item | — |'));

  const withCol = mutateMarkdownTable(md, 1, 'add-col');
  assert.ok(withCol.includes('| Key | Val | Column 3 |'));
  assert.ok(withCol.includes('| Name | Owner |'));
  assert.ok(withCol.includes('| foo | bar | — |'));

  const removedCol = mutateMarkdownTable(withCol, 1, 'remove-col');
  assert.ok(removedCol.includes('| Key | Val |'));
  assert.ok(!removedCol.includes('Column 3'));

  // Guard: never remove last remaining column
  const oneCol = '| Only |\n| --- |\n| x |';
  assert.equal(mutateMarkdownTable(oneCol, 0, 'remove-col'), oneCol);

  // Guard: removing row from header-only table is a safe no-op
  const emptyBody = '| A | B |\n| --- | --- |';
  assert.equal(mutateMarkdownTable(emptyBody, 0, 'remove-row'), emptyBody);

  // Guard: out-of-range table index leaves markdown untouched
  assert.equal(mutateMarkdownTable(md, 9, 'add-row'), md);
});

test('computeSnapshotDiff reports elements added/removed relative to current live canvas', () => {
  const current = [
    { id: 'a', text: 'API Gateway\nEnvoy', type: 'rectangle' },
    { id: 'b', text: 'Legacy Cache', type: 'rectangle' },
    { id: 'del', text: 'Deleted', type: 'rectangle', isDeleted: true },
  ];
  const snapshot = [
    { id: 'a', text: 'API Gateway\nEnvoy', type: 'rectangle' },
    { id: 'c', text: 'Redis Cluster', type: 'rectangle' },
  ];
  const diff = computeSnapshotDiff(current, snapshot);
  assert.deepEqual(diff.added, ['Redis Cluster']);
  assert.deepEqual(diff.removed, ['Legacy Cache']);
  assert.equal(diff.unchangedCount, 1);
});
