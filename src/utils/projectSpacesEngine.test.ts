import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createProjectSpace,
  computeSpaceHealthMetrics,
  filterScenesBySpace,
  toggleBoardInSpace,
  formatSpaceRiskLabel,
  INITIAL_PROJECT_SPACES,
} from './projectSpacesEngine';
import { SceneDocument } from '../types/excalidraw';

test('projectSpacesEngine - Create Project Space', () => {
  const space = createProjectSpace({
    name: 'Growth & Monetization',
    description: 'Stripe webhook sync, self-serve upgrades, and pricing experiments.',
    owner: 'Priya',
    targetQuarter: 'Q1 2027',
    boardIds: ['b1', 'b2'],
  });

  assert.ok(space.id.startsWith('space_'));
  assert.equal(space.name, 'Growth & Monetization');
  assert.equal(space.slug, 'growth-monetization');
  assert.equal(space.owner, 'Priya');
  assert.equal(space.boardIds.length, 2);
  assert.equal(space.status, 'active');
});

test('projectSpacesEngine - Compute space health metrics and exclude trashed/archived boards', () => {
  const space = INITIAL_PROJECT_SPACES[0]; // Core Infra (boardIds: scene_cloud_arch, scene_sketch_starter)

  const makeScene = (overrides: Partial<SceneDocument>): SceneDocument => ({
    id: 'scene_x',
    title: 'Scene X',
    folderId: 'folder_root',
    tags: [],
    isFavorite: false,
    author: 'Alex',
    collaboratorsCount: 1,
    comments: [],
    elements: [],
    appState: {
      viewBackgroundColor: '#ffffff',
      theme: 'light',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 1,
      hachureGap: 4,
    },
    updatedAt: 'Just now',
    ...overrides,
  });

  const mockScenes: SceneDocument[] = [
    makeScene({
      id: 'scene_cloud_arch',
      title: 'Cloud Architecture',
      elements: [
        {
          id: 'n1',
          type: 'rectangle',
          x: 0,
          y: 0,
          width: 100,
          height: 50,
          authorName: 'Alex',
          angle: 0,
          strokeColor: '#000',
          backgroundColor: '#fff',
          fillStyle: 'solid',
          strokeWidth: 1,
          strokeStyle: 'solid',
          roughness: 0,
          opacity: 100,
          roundness: false,
          seed: 1,
          version: 1,
          isDeleted: false,
        },
      ],
    }),
    makeScene({
      id: 'scene_sketch_starter',
      title: 'Trashed Sketch',
      isTrashed: true,
    }),
    makeScene({
      id: 'scene_other',
      title: 'Unrelated Board',
      updatedAt: 'Yesterday',
    }),
  ];

  const metrics = computeSpaceHealthMetrics(space, mockScenes);
  assert.equal(metrics.totalBoards, 1);
  assert.equal(metrics.totalElements, 1);
  assert.equal(metrics.activeContributors.length, 1);
  assert.equal(metrics.activeContributors[0], 'Alex');
  assert.equal(metrics.riskLevel, 'moderate');
  assert.equal(filterScenesBySpace(mockScenes, space).length, 1);

  assert.equal(formatSpaceRiskLabel('at_risk'), 'At Risk');
  assert.equal(formatSpaceRiskLabel('moderate'), 'Moderate');
  assert.equal(formatSpaceRiskLabel('healthy'), 'Healthy');

  const emptyMetrics = computeSpaceHealthMetrics(
    createProjectSpace({ name: 'Empty', description: '', owner: 'QA' }),
    mockScenes
  );
  assert.equal(emptyMetrics.riskLevel, 'at_risk');
  assert.ok(emptyMetrics.overallHealthScore < 55);
});

test('projectSpacesEngine - Filter scenes and toggle board membership', () => {
  let space = INITIAL_PROJECT_SPACES[1]; // Mobile Redesign
  assert.equal(space.boardIds.includes('b99'), false);

  space = toggleBoardInSpace(space, 'b99');
  assert.equal(space.boardIds.includes('b99'), true);

  space = toggleBoardInSpace(space, 'b99');
  assert.equal(space.boardIds.includes('b99'), false);
});
