import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUrlForRoute, isAppWorkspaceView, resolveRouteFromLocation } from './suiteRouting';
import {
  analyzeDiagramTopology,
  applyDiagramPatchToElements,
  buildWorkspaceAiContextPrompt,
  validateDiagramPatch,
} from './aiWorkspaceEngine';
import {
  computeNextFigurePlacement,
  createFigureContainerElement,
  isFigureContainerElement,
  listFigureContainers,
  summarizeFigureMarkdownEmbed,
} from './figureCanvasEngine';
import { createExcalidrawElement } from './excalidrawEngine';
import { sanitizeSceneElements, validateAndQuarantineScenes } from './offlineVault';
import { sanitizeWorkspacePayload } from './workspaceStoreLogic';

test('resolves and builds all new multi-page /app/* workspace routes cleanly', () => {
  assert.deepEqual(resolveRouteFromLocation('/app/home', '', ''), {
    view: 'app-home',
    workspaceLens: 'all',
    subApp: undefined,
  });
  assert.deepEqual(resolveRouteFromLocation('/app/files', '', ''), {
    view: 'app-files',
    workspaceLens: 'all',
    subApp: undefined,
  });
  assert.deepEqual(resolveRouteFromLocation('/app/projects/space_core_infra', '', ''), {
    view: 'app-project-detail',
    workspaceLens: 'all',
    resourceId: 'space_core_infra',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/folders/folder_arch', '', ''), {
    view: 'app-folder-detail',
    workspaceLens: 'all',
    resourceId: 'folder_arch',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/files/scene_cloud_arch', '', ''), {
    view: 'app-file-editor',
    workspaceLens: 'architect',
    subApp: undefined,
    sceneId: 'scene_cloud_arch',
    resourceId: 'scene_cloud_arch',
    editorMode: 'split',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/files/scene_cloud_arch/document', '', ''), {
    view: 'app-file-editor',
    workspaceLens: 'architect',
    subApp: undefined,
    sceneId: 'scene_cloud_arch',
    resourceId: 'scene_cloud_arch',
    editorMode: 'document',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/files/scene_cloud_arch/canvas', '', ''), {
    view: 'app-file-editor',
    workspaceLens: 'architect',
    subApp: undefined,
    sceneId: 'scene_cloud_arch',
    resourceId: 'scene_cloud_arch',
    editorMode: 'canvas',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/ai', '', ''), {
    view: 'app-ai',
    workspaceLens: 'all',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/templates', '', ''), {
    view: 'app-templates',
    workspaceLens: 'all',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/library', '', ''), {
    view: 'app-library',
    workspaceLens: 'all',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/styles', '', ''), {
    view: 'app-styles',
    workspaceLens: 'all',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/integrations', '', ''), {
    view: 'app-integrations',
    workspaceLens: 'all',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/settings/ai', '', ''), {
    view: 'app-settings',
    workspaceLens: 'all',
    settingsTab: 'ai',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/settings/account', '', ''), {
    view: 'app-settings',
    workspaceLens: 'all',
    settingsTab: 'account',
  });

  assert.equal(buildUrlForRoute('app-home'), '/app/home');
  assert.equal(buildUrlForRoute('app-files'), '/app/files');
  assert.equal(buildUrlForRoute('app-project-detail', { resourceId: 'p1' }), '/app/projects/p1');
  assert.equal(buildUrlForRoute('app-folder-detail', { resourceId: 'f1' }), '/app/folders/f1');
  assert.equal(
    buildUrlForRoute('app-file-editor', { sceneId: 'doc_1', editorMode: 'document' }),
    '/app/files/doc_1/document'
  );
  assert.equal(
    buildUrlForRoute('app-file-editor', { sceneId: 'doc_1', editorMode: 'canvas' }),
    '/app/files/doc_1/canvas'
  );
  assert.equal(buildUrlForRoute('app-settings', { settingsTab: 'ai' }), '/app/settings/ai');
  assert.equal(isAppWorkspaceView('app-ai'), true);
  assert.equal(isAppWorkspaceView('home'), false);
});

test('detects dependency cycles, orphans, and high fan-in bottlenecks cleanly', () => {
  const n1 = createExcalidrawElement({ id: 'n_api', type: 'rectangle', x: 0, y: 0, width: 120, height: 60, text: 'API' });
  const n2 = createExcalidrawElement({ id: 'n_auth', type: 'rectangle', x: 200, y: 0, width: 120, height: 60, text: 'Auth' });
  const n3 = createExcalidrawElement({ id: 'n_orphan', type: 'rectangle', x: 400, y: 200, width: 120, height: 60, text: 'Orphan' });
  const e1 = createExcalidrawElement({
    id: 'e1',
    type: 'arrow',
    x: 120,
    y: 30,
    width: 80,
    height: 0,
    points: [{ x: 0, y: 0 }, { x: 80, y: 0 }],
    startBinding: { elementId: 'n_api', focus: 0, gap: 4 },
    endBinding: { elementId: 'n_auth', focus: 0, gap: 4 },
  });
  const e2 = createExcalidrawElement({
    id: 'e2',
    type: 'arrow',
    x: 200,
    y: 40,
    width: -80,
    height: 0,
    points: [{ x: 0, y: 0 }, { x: -80, y: 0 }],
    text: 'token check',
    startBinding: { elementId: 'n_auth', focus: 0, gap: 4 },
    endBinding: { elementId: 'n_api', focus: 0, gap: 4 },
  });

  const analysis = analyzeDiagramTopology([n1, n2, n3, e1, e2]);
  assert.equal(analysis.nodeCount, 3);
  assert.equal(analysis.edgeCount, 2);
  assert.equal(analysis.cycles.length, 1);
  assert.deepEqual(analysis.orphanIds, ['n_orphan']);
  assert.equal(analysis.unlabeledEdgeCount, 1);
  assert.ok(analysis.findings.some((f) => f.category === 'cycle'));
});

test('validates and applies diagram patches with non-overlapping placement', () => {
  const existing = [
    createExcalidrawElement({ id: 'gateway', type: 'rectangle', x: 100, y: 100, width: 160, height: 70, text: 'Gateway' }),
  ];

  const bad = validateDiagramPatch({}, existing);
  assert.equal(bad.ok, false);

  const valid = validateDiagramPatch(
    {
      summary: 'Add Redis cache',
      mode: 'merge',
      nodesToAdd: [{ id: 'redis', label: 'Redis Cache', kind: 'database', subtitle: 'Cluster 7.2' }],
      edgesToAdd: [{ from: 'gateway', to: 'redis', label: 'GET/SET' }],
    },
    existing
  );
  assert.equal(valid.ok, true);
  if (!valid.ok) return;

  assert.equal(valid.preview.addNodes, 1);
  assert.equal(valid.preview.addEdges, 1);

  const next = applyDiagramPatchToElements(existing, valid.normalized, 'light');
  assert.equal(next.length, 3);
  const redisEl = next.find((e) => e.id === 'redis');
  assert.ok(redisEl);
  assert.ok(redisEl.x > 260);
});

test('creates and summarizes Figure containers and contained nodes', () => {
  const fig = createFigureContainerElement({ x: 400, y: 300 }, 'light', { title: 'Data Model' });
  assert.equal(isFigureContainerElement(fig), true);

  const child = createExcalidrawElement({
    id: 'tbl_users',
    type: 'rectangle',
    x: 240,
    y: 220,
    width: 140,
    height: 80,
    text: 'users',
  });
  const outside = createExcalidrawElement({
    id: 'outside',
    type: 'rectangle',
    x: 1100,
    y: 900,
    width: 100,
    height: 60,
    text: 'External',
  });

  const summaries = listFigureContainers([fig, child, outside]);
  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].title, 'Data Model');
  assert.deepEqual(summaries[0].childIds, ['tbl_users']);
  assert.equal(summaries[0].nodeCount, 1);
  assert.equal(summarizeFigureMarkdownEmbed(summaries[0]), `[[diagram:${fig.id}|Data Model]]`);

  const nextPos = computeNextFigurePlacement([fig]);
  assert.ok(nextPos.x > fig.x + fig.width);

  const ctx = buildWorkspaceAiContextPrompt({
    selectedElements: [child],
  });
  assert.ok(ctx.includes('tbl_users'));
});

test('sanitizes undefined, null, and missing-type elements across scenes and pages', () => {
  const validEl = createExcalidrawElement({
    id: 'el_valid',
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 120,
    height: 60,
    text: 'Service',
  });

  const mixed = [undefined, null, {}, { id: 'missing_type' }, { type: 'rectangle' }, { id: '', type: 'rectangle' }, validEl];
  assert.deepEqual(sanitizeSceneElements(mixed), [validEl]);
  assert.deepEqual(sanitizeSceneElements(null), []);

  const quarantined = validateAndQuarantineScenes([
    {
      id: 'scene_corrupt',
      title: 'Corrupt',
      elements: mixed,
      pages: [
        { id: 'page_1', name: 'Main', elements: [undefined, { id: 'bad_page_el' }, validEl] },
        null,
      ],
      appState: { theme: 'light' },
    },
  ]);
  assert.equal(quarantined.validScenes.length, 1);
  assert.equal(quarantined.validScenes[0].elements.length, 1);
  assert.equal(quarantined.validScenes[0].elements[0].id, 'el_valid');
  assert.equal(quarantined.validScenes[0].pages?.length, 1);
  assert.equal(quarantined.validScenes[0].pages?.[0].elements.length, 1);
  assert.equal(quarantined.validScenes[0].pages?.[0].elements[0].id, 'el_valid');

  const payload = sanitizeWorkspacePayload({
    scenes: [
      {
        id: 'scene_srv',
        title: 'Server Scene',
        elements: mixed,
        pages: [{ id: 'p1', name: 'Page 1', elements: [undefined, { id: 'no_type' }, validEl] }],
      },
    ],
    folders: [{ id: 'f1', name: 'Root' }],
  });
  assert.equal(payload.ok, true);
  if (!payload.ok) return;
  const savedScene = payload.payload.scenes[0] as {
    elements: Array<{ id: string; type: string }>;
    pages?: Array<{ elements: Array<{ id: string; type: string }> }>;
  };
  assert.equal(savedScene.elements.length, 1);
  assert.equal(savedScene.elements[0].id, 'el_valid');
  assert.equal(savedScene.pages?.[0].elements.length, 1);
  assert.equal(savedScene.pages?.[0].elements[0].id, 'el_valid');
});

test('deduplicates existing node IDs on merge patches and honors active-page context overrides', () => {
  const gateway = createExcalidrawElement({
    id: 'gateway',
    type: 'rectangle',
    x: 120,
    y: 120,
    width: 160,
    height: 70,
    text: 'Old Gateway',
  });
  const staleNode = createExcalidrawElement({
    id: 'stale_page_node',
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 120,
    height: 60,
    text: 'Stale Page Service',
  });
  const activeNode = createExcalidrawElement({
    id: 'active_page_node',
    type: 'rectangle',
    x: 80,
    y: 80,
    width: 140,
    height: 64,
    text: 'Active Billing API',
  });

  const merged = applyDiagramPatchToElements(
    [gateway],
    {
      summary: 'Update gateway label',
      mode: 'merge',
      nodesToAdd: [
        { id: 'gateway', label: 'Edge Gateway v2', kind: 'service', subtitle: 'Kong 3.6' },
      ],
      edgesToAdd: [],
      nodeIdsToRemove: [],
      renameUpdates: [],
    },
    'light'
  );
  assert.equal(merged.filter((el) => el.id === 'gateway').length, 1);
  const updatedGateway = merged.find((el) => el.id === 'gateway');
  assert.ok(updatedGateway);
  assert.equal(updatedGateway.text, 'Edge Gateway v2');
  assert.equal(updatedGateway.subtitle, 'Kong 3.6');

  const promptCtx = buildWorkspaceAiContextPrompt({
    scene: {
      id: 'scene_multi',
      title: 'Multi-page Arch',
      elements: [staleNode],
      folderId: null,
      tags: [],
      isFavorite: false,
      author: 'test',
      createdAt: 0,
      updatedAt: 0,
      appState: {
        viewBackgroundColor: '#ffffff',
        theme: 'light',
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        gridMode: 'dots',
        snapToGrid: true,
        tool: 'select',
        selectedElementIds: [],
        strokeColor: '#000',
        backgroundColor: 'transparent',
        fillStyle: 'solid',
        strokeWidth: 2,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        fontSize: 16,
        fontFamily: 'inter',
        textAlign: 'left',
        startArrowhead: null,
        endArrowhead: 'arrow',
      },
    } as unknown as Parameters<typeof buildWorkspaceAiContextPrompt>[0]['scene'],
    elementsOverride: [activeNode],
    dslCode: 'BillingAPI [icon: server]\nBillingAPI > LedgerDB',
  });
  assert.ok(promptCtx.includes('Active Billing API'));
  assert.ok(!promptCtx.includes('Stale Page Service'));
  assert.ok(promptCtx.includes('BillingAPI > LedgerDB'));
});

