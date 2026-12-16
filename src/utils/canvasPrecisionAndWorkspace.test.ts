import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  applyUniformGapSpacing,
  matchSelectedElementSizes,
  selectSimilarElements,
} from './canvasProEngine';
import {
  computeWorkspaceInsights,
  importUniversalWorkspaceFile,
  serializeSelectedScenesBundle,
} from './workspaceHubEngine';
import { SAMPLE_OPENAPI_SPEC } from './architectFileImporters';
import { exportElementsToDrawioXml } from './interopExportEngine';
import { SceneDocument } from '../types/excalidraw';

test('selectSimilarElements matches by type, stroke color, and fill color while skipping locked shapes', () => {
  const r1 = createExcalidrawElement({ id: 'r1', type: 'rectangle', x: 0, y: 0, width: 100, height: 60, strokeColor: '#2563eb', backgroundColor: '#eff6ff' });
  const r2 = createExcalidrawElement({ id: 'r2', type: 'rectangle', x: 150, y: 0, width: 140, height: 80, strokeColor: '#dc2626', backgroundColor: '#eff6ff' });
  const e1 = createExcalidrawElement({ id: 'e1', type: 'ellipse', x: 320, y: 0, width: 100, height: 100, strokeColor: '#2563eb', backgroundColor: '#fef2f2' });
  const locked = createExcalidrawElement({ id: 'r_lock', type: 'rectangle', x: 450, y: 0, width: 100, height: 60, strokeColor: '#2563eb', backgroundColor: '#eff6ff', locked: true });

  const all = [r1, r2, e1, locked];
  assert.deepEqual(selectSimilarElements(all, 'r1', 'type'), ['r1', 'r2']);
  assert.deepEqual(selectSimilarElements(all, 'r1', 'color'), ['r1', 'e1']);
  assert.deepEqual(selectSimilarElements(all, 'r1', 'fill'), ['r1', 'r2']);
});

test('matchSelectedElementSizes and applyUniformGapSpacing resize and space selected elements deterministically', () => {
  const a = createExcalidrawElement({ id: 'a', type: 'rectangle', x: 100, y: 100, width: 200, height: 90 });
  const b = createExcalidrawElement({ id: 'b', type: 'rectangle', x: 420, y: 110, width: 120, height: 50 });
  const c = createExcalidrawElement({ id: 'c', type: 'rectangle', x: 700, y: 95, width: 150, height: 70 });

  const matched = matchSelectedElementSizes([a, b, c], ['a', 'b', 'c'], 'both');
  assert.equal(matched[1].width, 200);
  assert.equal(matched[1].height, 90);
  assert.equal(matched[2].width, 200);
  assert.equal(matched[2].height, 90);

  const spaced = applyUniformGapSpacing(matched, ['a', 'b', 'c'], 'horizontal', 24);
  assert.equal(spaced[0].x, 100);
  assert.equal(spaced[1].x, 100 + 200 + 24);
  assert.equal(spaced[2].x, 100 + 200 + 24 + 200 + 24);
});

test('importUniversalWorkspaceFile imports OpenAPI YAML and Draw.io XML into typed Architect SceneDocuments', () => {
  const openApiImport = importUniversalWorkspaceFile(SAMPLE_OPENAPI_SPEC, 'payments-openapi.yaml', 'folder_arch');
  assert.ok(openApiImport);
  assert.equal(openApiImport.scene.appType, 'architect');
  assert.equal(openApiImport.formatLabel, 'OpenAPI Spec');
  assert.ok(openApiImport.scene.elements.length >= 5);
  assert.ok(openApiImport.scene.architectDslCode && openApiImport.scene.architectDslCode.includes('APIGateway'));

  const xml = exportElementsToDrawioXml(
    [
      createExcalidrawElement({ id: 'x1', type: 'rectangle', x: 40, y: 40, width: 140, height: 70, text: 'Edge Proxy' }),
      createExcalidrawElement({ id: 'x2', type: 'rectangle', x: 260, y: 40, width: 140, height: 70, text: 'Worker Pool' }),
    ],
    'Edge Flow'
  );
  const drawioImport = importUniversalWorkspaceFile(xml, 'edge-flow.drawio', 'folder_arch');
  assert.ok(drawioImport);
  assert.equal(drawioImport.formatLabel, 'Draw.io XML');
  assert.equal(drawioImport.scene.appType, 'architect');
  assert.ok(drawioImport.scene.elements.length >= 2);
});

test('computeWorkspaceInsights and serializeSelectedScenesBundle summarize and bundle scenes accurately', () => {
  const baseAppState = {
    viewBackgroundColor: '#ffffff',
    zoom: 1,
    scrollX: 0,
    scrollY: 0,
    gridSize: 20,
    gridStyle: 'dots' as const,
    complexityMode: 'sketch' as const,
    theme: 'light' as const,
    zenModeEnabled: false,
    viewModeEnabled: false,
    roughBowing: 1,
    hachureGap: 5,
  };
  const scenes: SceneDocument[] = [
    {
      id: 's1',
      title: 'Shared Sketch',
      appType: 'sketch',
      folderId: 'f1',
      tags: ['UI'],
      updatedAt: 'Just now',
      isFavorite: false,
      author: 'You',
      collaboratorsCount: 2,
      shareMode: 'edit',
      elements: [createExcalidrawElement({ id: 'e1', type: 'rectangle', x: 0, y: 0, width: 100, height: 50 })],
      comments: [
        {
          id: 'c1',
          x: 10,
          y: 10,
          createdAt: '1m',
          resolved: false,
          messages: [{ id: 'm1', author: 'Alex', avatarColor: '#2563eb', text: 'Check alignment', timestamp: '1m' }],
        },
        {
          id: 'c2',
          x: 20,
          y: 20,
          createdAt: '2m',
          resolved: true,
          messages: [{ id: 'm2', author: 'Sam', avatarColor: '#16a34a', text: 'Fixed', timestamp: '2m' }],
        },
      ],
      appState: baseAppState,
    },
    {
      id: 's2',
      title: 'Trashed Draft',
      appType: 'workshop',
      folderId: 'f1',
      tags: [],
      updatedAt: 'Yesterday',
      isFavorite: false,
      isTrashed: true,
      author: 'You',
      collaboratorsCount: 1,
      elements: [],
      comments: [
        {
          id: 'c3',
          x: 0,
          y: 0,
          createdAt: '1d',
          resolved: false,
          messages: [{ id: 'm3', author: 'Alex', avatarColor: '#2563eb', text: 'Ignored', timestamp: '1d' }],
        },
      ],
      appState: baseAppState,
    },
  ];

  const insights = computeWorkspaceInsights(scenes);
  assert.equal(insights.activeBoards, 1);
  assert.equal(insights.boardsWithOpenComments, 1);
  assert.equal(insights.openCommentsCount, 1);
  assert.equal(insights.sharedLiveBoards, 1);
  assert.equal(insights.totalElements, 1);

  const bundle = JSON.parse(serializeSelectedScenesBundle(scenes, new Set(['s1'])));
  assert.equal(bundle.format, 'velum-workspace-bundle');
  assert.equal(bundle.boardCount, 1);
  assert.equal(bundle.scenes[0].id, 's1');
});
