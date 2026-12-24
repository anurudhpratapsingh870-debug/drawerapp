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
