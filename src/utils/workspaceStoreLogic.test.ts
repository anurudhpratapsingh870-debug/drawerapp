import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCanvasHdDpr, sanitizeWorkspacePayload } from './workspaceStoreLogic';

test('sanitizeWorkspacePayload accepts valid workspace state and filters invalid records', () => {
  const result = sanitizeWorkspacePayload({
    scenes: [
      { id: 'scene_1', title: 'Main Board', elements: [] },
      { id: '', title: 'Bad Scene', elements: [] },
      'not-an-object',
    ],
    folders: [
      { id: 'folder_1', name: 'Architecture' },
      { id: 'bad_folder' },
    ],
    libraries: [{ id: 'lib_1', name: 'Cloud' }],
    folderContexts: { folder_1: 'Primary system docs' },
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.payload.scenes.length, 1);
    assert.equal(result.payload.folders.length, 1);
    assert.equal(result.payload.libraries.length, 1);
    assert.equal(result.payload.folderContexts.folder_1, 'Primary system docs');
  }
});

test('sanitizeWorkspacePayload rejects non-object or missing arrays', () => {
  assert.equal(sanitizeWorkspacePayload(null).ok, false);
  assert.equal(sanitizeWorkspacePayload({ scenes: [] }).ok, false);
  assert.equal(sanitizeWorkspacePayload({ folders: [] }).ok, false);
});

test('computeCanvasHdDpr matches physical display density (1x to 3x) to avoid bilinear downsampling blur', () => {
  assert.equal(computeCanvasHdDpr(1), 1);
  assert.equal(computeCanvasHdDpr(undefined), 1);
  assert.equal(computeCanvasHdDpr(1.25), 1.25);
  assert.equal(computeCanvasHdDpr(1.5), 1.5);
  assert.equal(computeCanvasHdDpr(2), 2);
  assert.equal(computeCanvasHdDpr(2.5), 2.5);
  assert.equal(computeCanvasHdDpr(4), 3);
});

test('sanitizeWorkspacePayload heals missing or non-finite element geometry', () => {
  const result = sanitizeWorkspacePayload({
    scenes: [
      {
        id: 'scene_broken',
        title: 'Recovered Scene',
        elements: [
          { id: 'el_1', type: 'rectangle', x: 120, width: 170, height: 84 },
          { id: 'el_2', type: 'diamond', x: Number.NaN, y: undefined, width: 100, height: 60 },
        ],
      },
    ],
    folders: [],
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    const firstScene = result.payload.scenes[0] as { elements: Array<Record<string, unknown>> };
    const els = firstScene.elements;
    assert.equal(els[0].x, 120);
    assert.equal(els[0].y, 0);
    assert.equal(els[1].x, 0);
    assert.equal(els[1].y, 0);
  }
});

test('sanitizeWorkspacePayload keeps the newer duplicate scene for ISO dates and Just now', () => {
  const result = sanitizeWorkspacePayload({
    scenes: [
      { id: 'dup_1', title: 'Old Copy', updatedAt: '2026-12-01T10:00:00.000Z', elements: [] },
      { id: 'dup_1', title: 'New Copy', updatedAt: 'Just now', elements: [] },
      { id: 'dup_2', title: 'ISO Older', updatedAt: '2026-12-10T10:00:00.000Z', elements: [] },
      { id: 'dup_2', title: 'ISO Newer', updatedAt: '2026-12-20T10:00:00.000Z', elements: [] },
    ],
    folders: [],
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    const byId = new Map(
      (result.payload.scenes as Array<{ id: string; title: string }>).map((s) => [s.id, s.title])
    );
    assert.equal(byId.get('dup_1'), 'New Copy');
    assert.equal(byId.get('dup_2'), 'ISO Newer');
  }
});
