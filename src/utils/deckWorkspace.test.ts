import test from 'node:test';
import assert from 'node:assert/strict';
import {
  closeOpenDeckTab,
  reopenLastClosedDeckTab,
  reorderOpenDeckTabs,
  sortDeckScenes,
  upsertOpenDeckTab,
} from './deckWorkspace';
import type { SceneDocument } from '../types/excalidraw';

function mockScene(id: string, title: string, updatedAt: string, slideCount = 1): SceneDocument {
  return {
    id,
    title,
    appType: 'deck',
    folderId: 'root',
    updatedAt,
    elements: [],
    studioData: {
      deck: {
        slides: Array.from({ length: slideCount }, (_, i) => ({
          id: `${id}_s${i}`,
          layout: 'title',
          title: `Slide ${i + 1}`,
          bullets: [],
          metrics: [],
          speakerNotes: '',
          surface: 'paper',
        })),
      },
    },
  } as unknown as SceneDocument;
}

test('sortDeckScenes orders by updated, oldest, title, and slide count', () => {
  const scenes = [
    mockScene('a', 'Zebra Deck', '2026-01-02T00:00:00Z', 2),
    mockScene('b', 'Alpha Deck', '2026-01-03T00:00:00Z', 1),
    mockScene('c', 'Middle Deck', '2026-01-01T00:00:00Z', 5),
  ];
  assert.deepEqual(sortDeckScenes(scenes, 'updated').map((s) => s.id), ['b', 'a', 'c']);
  assert.deepEqual(sortDeckScenes(scenes, 'oldest').map((s) => s.id), ['c', 'a', 'b']);
  assert.deepEqual(sortDeckScenes(scenes, 'title').map((s) => s.id), ['b', 'c', 'a']);
  assert.deepEqual(sortDeckScenes(scenes, 'slides').map((s) => s.id), ['c', 'a', 'b']);
});

test('open deck tabs support upsert, reorder, close neighbor selection, and reopen', () => {
  let state = { open: [], closed: [] } as ReturnType<typeof upsertOpenDeckTab>;
  state = upsertOpenDeckTab(state, { sceneId: 'd1', title: 'One', activeSlideId: 's1', zoomPct: 70 });
  state = upsertOpenDeckTab(state, { sceneId: 'd2', title: 'Two', activeSlideId: 's2', zoomPct: 80 });
  state = upsertOpenDeckTab(state, { sceneId: 'd3', title: 'Three' });
  assert.deepEqual(state.open.map((t) => t.sceneId), ['d1', 'd2', 'd3']);

  state = reorderOpenDeckTabs(state, 'd3', 'd1');
  assert.deepEqual(state.open.map((t) => t.sceneId), ['d3', 'd1', 'd2']);

  state = upsertOpenDeckTab(state, { sceneId: 'd1', title: 'One Renamed' });
  assert.equal(state.open.find((t) => t.sceneId === 'd1')?.title, 'One Renamed');
  assert.equal(state.open.find((t) => t.sceneId === 'd1')?.zoomPct, 70);

  const closed = closeOpenDeckTab(state, 'd1');
  assert.equal(closed.nextActiveSceneId, 'd2');
  assert.deepEqual(closed.tabs.open.map((t) => t.sceneId), ['d3', 'd2']);
  assert.equal(closed.tabs.closed[0]?.sceneId, 'd1');

  const reopened = reopenLastClosedDeckTab(closed.tabs);
  assert.equal(reopened.reopened?.sceneId, 'd1');
  assert.equal(reopened.tabs.closed.length, 0);
  assert.equal(reopened.tabs.open.some((t) => t.sceneId === 'd1'), true);
});
