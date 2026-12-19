import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAN_LIMITS,
  canCreateActiveFileForPlan,
  computeFolderDepth,
  evaluateFileDeleteAction,
  isValidLinkAccessMode,
  matchesAllowedEmailDomain,
  normalizeTeamRole,
  paginateWorkspaceFiles,
  projectSceneToApiFile,
  sanitizeDiagramFormat,
  sanitizeUserThemeMode,
  validateFolderParent,
  type FolderNode,
} from './eraserPhase1Core.ts';

test('folder nesting enforces strict 2-level maximum and blocks cycles', () => {
  const folders: FolderNode[] = [
    { id: 'root_a', name: 'Architecture', parentId: '' },
    { id: 'child_a1', name: 'Services', parentId: 'root_a' },
    { id: 'root_b', name: 'Product', parentId: '' },
  ];

  assert.equal(computeFolderDepth('root_a', folders), 0);
  assert.equal(computeFolderDepth('child_a1', folders), 1);

  // Creating root folder is valid (depth 0)
  assert.deepEqual(validateFolderParent(folders, ''), { ok: true, parentId: '', depth: 0 });
  // Creating child inside root folder is valid (depth 1)
  assert.deepEqual(validateFolderParent(folders, 'root_a'), { ok: true, parentId: 'root_a', depth: 1 });
  // Creating grandchild inside child folder is blocked (depth 2 > max 1)
  const tooDeep = validateFolderParent(folders, 'child_a1');
  assert.equal(tooDeep.ok, false);
  // Self-parenting blocked
  const selfRef = validateFolderParent(folders, 'root_a', 'root_a');
  assert.equal(selfRef.ok, false);
  // Moving root_a (which has child_a1) under root_b would create depth 2 -> blocked
  const childOverflow = validateFolderParent(folders, 'root_b', 'root_a');
  assert.equal(childOverflow.ok, false);
  // Missing parent rejected
  assert.equal(validateFolderParent(folders, 'missing').ok, false);
});

test('archive-before-delete blocks permanent deletion on active files', () => {
  assert.deepEqual(evaluateFileDeleteAction({ isArchived: false }, false), {
    ok: true,
    action: 'archive',
  });
  const blocked = evaluateFileDeleteAction({ isArchived: false, isTrashed: false }, true);
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.status, 409);

  assert.deepEqual(evaluateFileDeleteAction({ isArchived: true }, true), {
    ok: true,
    action: 'delete',
  });
  assert.deepEqual(evaluateFileDeleteAction({ isTrashed: true }, true), {
    ok: true,
    action: 'delete',
  });
});

test('plan quota enforcement caps free tier at 3 active files and allows unlimited paid', () => {
  assert.equal(PLAN_LIMITS.free.maxActiveFiles, 3);
  assert.equal(canCreateActiveFileForPlan('free', 2).ok, true);
  const capped = canCreateActiveFileForPlan('free', 3);
  assert.equal(capped.ok, false);
  if (!capped.ok) assert.equal(capped.status, 402);

  assert.equal(canCreateActiveFileForPlan('business', 100).ok, true);
  assert.equal(canCreateActiveFileForPlan('enterprise', 10000).ok, true);
});

test('paginateWorkspaceFiles supports filtering, sorting, and cursor pagination', () => {
  const sample = [
    { id: 'f1', folderId: 'a', authorName: 'Maya', type: 'canvas', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-03T00:00:00Z', isArchived: false },
    { id: 'f2', folderId: 'a', authorName: 'Sam', type: 'map', createdAt: '2026-01-02T00:00:00Z', updatedAt: '2026-01-05T00:00:00Z', isArchived: false },
    { id: 'f3', folderId: 'b', authorName: 'Maya', type: 'canvas', createdAt: '2026-01-04T00:00:00Z', updatedAt: '2026-01-04T00:00:00Z', isArchived: false },
    { id: 'f4', folderId: 'a', authorName: 'Maya', type: 'canvas', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-09T00:00:00Z', isArchived: true },
  ];

  const page1 = paginateWorkspaceFiles(sample, { limit: 2, sort: '-updatedAt' });
  assert.equal(page1.total, 3);
  assert.deepEqual(page1.items.map((x) => x.id), ['f2', 'f3']);
  assert.ok(page1.nextCursor);

  const page2 = paginateWorkspaceFiles(sample, { limit: 2, sort: '-updatedAt', cursor: page1.nextCursor! });
  assert.deepEqual(page2.items.map((x) => x.id), ['f1']);
  assert.equal(page2.nextCursor, null);

  const onlyMaps = paginateWorkspaceFiles(sample, { type: 'map' });
  assert.deepEqual(onlyMaps.items.map((x) => x.id), ['f2']);

  const withArchived = paginateWorkspaceFiles(sample, { folderId: 'a', includeArchived: true });
  assert.equal(withArchived.total, 3);
});

test('role mapping, theme modes, diagram format, linkAccess, and email domain matching', () => {
  assert.equal(normalizeTeamRole('Owner'), 'admin');
  assert.equal(normalizeTeamRole('Admin'), 'admin');
  assert.equal(normalizeTeamRole('Editor'), 'member');
  assert.equal(normalizeTeamRole('Viewer'), 'guest');

  assert.equal(sanitizeUserThemeMode('dark'), 'dark');
  assert.equal(sanitizeUserThemeMode('light'), 'light');
  assert.equal(sanitizeUserThemeMode('invalid'), 'system');

  assert.equal(sanitizeDiagramFormat('code'), 'code');
  assert.equal(sanitizeDiagramFormat('anything'), 'freeform');

  assert.equal(isValidLinkAccessMode('sso-readable'), true);
  assert.equal(isValidLinkAccessMode('invalid-mode'), false);

  assert.equal(matchesAllowedEmailDomain('alice@acme.io', 'acme.io', true), true);
  assert.equal(matchesAllowedEmailDomain('alice@ACME.IO', '@acme.io', true), true);
  assert.equal(matchesAllowedEmailDomain('alice@other.io', 'acme.io', true), false);
  assert.equal(matchesAllowedEmailDomain('alice@acme.io', 'acme.io', false), false);

  const projected = projectSceneToApiFile({
    id: 'sc_1',
    title: 'Core Topology',
    appType: 'atlas',
    shareMode: 'view',
    folderId: 'root_a',
    elements: [{ id: 'e1' }],
    createdAt: 1730000000000,
    updatedAt: 1730001000000,
  });
  assert.equal(projected.type, 'map');
  assert.equal(projected.linkAccess, 'publicly-viewable');
  assert.equal(projected.isPrivate, false);
  assert.equal(projected.isArchived, false);
});
