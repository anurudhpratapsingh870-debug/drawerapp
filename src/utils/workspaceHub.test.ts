import test from 'node:test';
import assert from 'node:assert/strict';
import { SceneDocument, WorkspaceFolder } from '../types/excalidraw';
import {
  COMMUNITY_LIBRARY_CATALOG,
  buildEmbedIframeCode,
  buildShareableUrl,
  createBoardShareConfig,
  extractWorkspaceTags,
  filterWorkspaceBoards,
  getOpenSessionRemainingLabel,
  installCommunityLibraryPack,
  isCommunityPackInstalled,
  parseImportedSceneJSON,
  removeCommunityLibraryPack,
  revokeBoardShareConfig,
  routeTargetSceneForSubApp,
} from './workspaceHubEngine';
import { resolveRouteFromLocation } from './suiteRouting';

function makeScene(overrides: Partial<SceneDocument>): SceneDocument {
  return {
    id: overrides.id || 'scene_1',
    title: overrides.title || 'Untitled',
    appType: overrides.appType || 'sketch',
    folderId: overrides.folderId || 'f_root',
    tags: overrides.tags || [],
    updatedAt: overrides.updatedAt || 'Just now',
    isFavorite: overrides.isFavorite ?? false,
    isArchived: overrides.isArchived ?? false,
    isTrashed: overrides.isTrashed ?? false,
    author: 'Tester',
    collaboratorsCount: 1,
    elements: overrides.elements || [],
    comments: [],
    shareMode: overrides.shareMode,
    shareLinkToken: overrides.shareLinkToken,
    openSessionExpiresAt: overrides.openSessionExpiresAt,
    allowEmbed: overrides.allowEmbed,
    appState: {
      viewBackgroundColor: '#ffffff',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      gridStyle: 'none',
      theme: 'light',
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 1,
      hachureGap: 5,
    },
  };
}

const FOLDERS: WorkspaceFolder[] = [
  { id: 'f_root', name: 'Engineering', parentId: null, color: '#2563eb', iconName: 'Folder' },
  { id: 'f_child', name: 'Q4 Specs', parentId: 'f_root', color: '#16a34a', iconName: 'Folder' },
  { id: 'f_other', name: 'Design', parentId: null, color: '#ea580c', iconName: 'Folder' },
];

test('routeTargetSceneForSubApp strictly selects board matching requested sub-app over stale lastSceneId', () => {
  const scenes = [
    makeScene({ id: 'arch_1', appType: 'architect' }),
    makeScene({ id: 'sketch_1', appType: 'sketch' }),
    makeScene({ id: 'work_1', appType: 'workshop' }),
  ];

  // Even if preferredSceneId is arch_1 (from localStorage), /app/sketch must open sketch_1
  assert.equal(routeTargetSceneForSubApp(scenes, 'sketch', 'arch_1'), 'sketch_1');
  assert.equal(routeTargetSceneForSubApp(scenes, 'workshop', 'arch_1'), 'work_1');
  assert.equal(routeTargetSceneForSubApp(scenes, 'architect', 'sketch_1'), 'arch_1');
  // Without subApp, preferredSceneId is honored
  assert.equal(routeTargetSceneForSubApp(scenes, undefined, 'work_1'), 'work_1');
});

test('suiteRouting resolves /app/workspace, /app/sketch, and /app/workshop cleanly', () => {
  assert.equal(resolveRouteFromLocation('/app/workspace', '', '').view, 'workspace');
  const sketchRoute = resolveRouteFromLocation('/app/sketch', '', '');
  assert.equal(sketchRoute.view, 'editor');
  assert.equal(sketchRoute.subApp, 'sketch');
  const workshopRoute = resolveRouteFromLocation('/app/workshop', '', '');
  assert.equal(workshopRoute.view, 'editor');
  assert.equal(workshopRoute.subApp, 'workshop');
});

test('filterWorkspaceBoards separates Home, Shared, Archive, Trash, nested folders, and tags', () => {
  const scenes = [
    makeScene({ id: 's_home', folderId: 'f_child', tags: ['Wireframe', 'Q4'], appType: 'sketch' }),
    makeScene({
      id: 's_shared',
      folderId: 'f_other',
      tags: ['Retro'],
      appType: 'workshop',
      shareMode: 'open-session',
      shareLinkToken: 'vlm_abc',
    }),
    makeScene({ id: 's_arch', folderId: 'f_root', isArchived: true, appType: 'architect' }),
    makeScene({ id: 's_trash', folderId: 'f_root', isTrashed: true, appType: 'sketch' }),
  ];

  assert.deepEqual(
    filterWorkspaceBoards(scenes, FOLDERS, { section: 'all', appFilter: 'all' }).map((s) => s.id),
    ['s_home', 's_shared']
  );
  assert.deepEqual(
    filterWorkspaceBoards(scenes, FOLDERS, { section: 'shared', appFilter: 'all' }).map((s) => s.id),
    ['s_shared']
  );
  assert.deepEqual(
    filterWorkspaceBoards(scenes, FOLDERS, { section: 'archived', appFilter: 'all' }).map((s) => s.id),
    ['s_arch']
  );
  assert.deepEqual(
    filterWorkspaceBoards(scenes, FOLDERS, { section: 'trash', appFilter: 'all' }).map((s) => s.id),
    ['s_trash']
  );
  // Parent folder includes child folder scenes
  assert.deepEqual(
    filterWorkspaceBoards(scenes, FOLDERS, { section: 'f_root', appFilter: 'all' }).map((s) => s.id),
    ['s_home']
  );
  // Tag filter is case-insensitive
  assert.deepEqual(
    filterWorkspaceBoards(scenes, FOLDERS, { section: 'all', appFilter: 'all', tagFilter: 'wireframe' }).map(
      (s) => s.id
    ),
    ['s_home']
  );
  // Extracted tags exclude archived/trashed scenes
  assert.deepEqual(extractWorkspaceTags(scenes), [
    { tag: 'Q4', count: 1 },
    { tag: 'Retro', count: 1 },
    { tag: 'Wireframe', count: 1 },
  ]);
});

test('share links, 24h Open Session countdown, iframe embed, and revoke work deterministically', () => {
  const base = makeScene({ id: 'scene_ws_1', title: 'Sprint "Q4" Retro', appType: 'workshop' });
  const now = 1_700_000_000_000;
  const patch = createBoardShareConfig(base, 'open-session', {
    allowEmbed: true,
    passwordHint: 'Team Pin',
    nowMs: now,
  });

  assert.equal(patch.shareMode, 'open-session');
  assert.ok(patch.shareLinkToken?.startsWith('vlm_'));
  assert.equal(patch.openSessionExpiresAt, now + 24 * 60 * 60 * 1000);
  assert.equal(getOpenSessionRemainingLabel(patch.openSessionExpiresAt, now + 2 * 60 * 60 * 1000), '22h 0m left');
  assert.equal(getOpenSessionRemainingLabel(patch.openSessionExpiresAt, now + 25 * 60 * 60 * 1000), 'Expired');

  const shared = { ...base, ...patch };
  const url = buildShareableUrl(shared, 'https://velum.app/');
  assert.ok(url.startsWith('https://velum.app/?view=editor&app=workshop&scene=scene_ws_1&mode=open-session'));
  const iframe = buildEmbedIframeCode(shared, 'https://velum.app');
  assert.ok(iframe.includes('&embed=1'));
  assert.ok(iframe.includes('Sprint &quot;Q4&quot; Retro'));

  const revoked = revokeBoardShareConfig();
  assert.equal(revoked.shareMode, 'private');
  assert.equal(revoked.shareLinkToken, undefined);
  assert.equal(revoked.allowEmbed, false);
});

test('parseImportedSceneJSON imports valid .excalidraw JSON and rejects malformed text', () => {
  const raw = JSON.stringify({
    type: 'excalidraw',
    version: 2,
    elements: [
      { id: 'r1', type: 'rectangle', x: 10, y: 20, width: 180, height: 90, text: 'Auth API' },
      { id: 'a1', type: 'arrow', x: 190, y: 65, width: 80, height: 2, points: [[0, 0], [80, 0]] },
    ],
    appState: { viewBackgroundColor: '#fefefe' },
  });

  const imported = parseImportedSceneJSON(raw, 'my_checkout_flow.excalidraw', 'f_root', 'sketch');
  assert.ok(imported);
  assert.equal(imported!.title, 'my checkout flow');
  assert.equal(imported!.appType, 'sketch');
  assert.equal(imported!.elements.length, 2);
  assert.equal(imported!.elements[0].text, 'Auth API');
  assert.equal(imported!.appState.viewBackgroundColor, '#fefefe');

  assert.equal(parseImportedSceneJSON('{broken json', 'bad.excalidraw', 'f_root'), null);
});

test('community library catalog installs idempotently and removes cleanly', () => {
  assert.ok(COMMUNITY_LIBRARY_CATALOG.length >= 6);
  const targetId = COMMUNITY_LIBRARY_CATALOG[0].id;
  let libs = installCommunityLibraryPack([], targetId);
  assert.equal(libs.length, 1);
  assert.equal(isCommunityPackInstalled(libs, targetId), true);

  // Installing twice does not duplicate
  libs = installCommunityLibraryPack(libs, targetId);
  assert.equal(libs.length, 1);

  libs = removeCommunityLibraryPack(libs, targetId);
  assert.equal(libs.length, 0);
  assert.equal(isCommunityPackInstalled(libs, targetId), false);
});
