import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDeckSlide,
  advancePresenterStep,
  applySlashCommand,
  attachPortalToSlide,
  auditDeckReadability,
  computeWordCloudLayout,
  createDefaultDeckState,
  deleteDeckSlide,
  duplicateDeckSlide,
  exportDeckToMarkdownHandout,
  exportDeckToPptxBytes,
  exportDeckToStandaloneHtml,
  exportEngagementToCsv,
  exportEngagementToMarkdown,
  generateDeckFromWorkspaceScenes,
  getPresentableSlides,
  getSlideBuildStepCount,
  hydrateDeckState,
  importMarkdownToDeck,
  importPptxBytesToDeck,
  moveDeckSlideToIndex,
  parseChartCsv,
  reorderDeckSlide,
  resolveLivePortalSummary,
  serializeChartCsv,
  submitWordCloudEntry,
  syncDeckToPreviewElements,
  toggleSlideHidden,
  toggleWordCloudHidden,
  voteDeckSlidePoll,
} from './deckEngine';
import { createDefaultPlanState } from './planEngine';
import { buildQrSvgString, generateQrMatrix } from './qrCodeSvg';
import { SceneDocument } from '../types/excalidraw';

function makeMockScene(partial: Partial<SceneDocument>): SceneDocument {
  return {
    id: partial.id || 'scene_mock_1',
    title: partial.title || 'Mock Board',
    folderId: 'folder_arch',
    tags: [],
    updatedAt: 'Just now',
    isFavorite: false,
    author: 'Tester',
    collaboratorsCount: 1,
    elements: [],
    comments: [],
    appType: partial.appType || 'plan',
    studioData: partial.studioData,
    appState: {
      viewBackgroundColor: '#ffffff',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      theme: 'light',
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 0,
      hachureGap: 5,
    },
  };
}

test('default Deck state seeds 5 editorial slides, hydrates cleanly, and supports add/duplicate/reorder/hide/delete', () => {
  const state = createDefaultDeckState();
  assert.equal(state.slides.length, 5);
  assert.equal(state.viewFormat, 'slides');
  assert.ok(state.brandKit.logoLabel);

  const added = addDeckSlide(state, 'metrics', 'ds_1');
  assert.equal(added.state.slides.length, 6);
  assert.equal(added.state.slides[1].id, added.newSlideId);

  const duped = duplicateDeckSlide(added.state, 'ds_1');
  assert.equal(duped.state.slides.length, 7);
  assert.ok(duped.state.slides[1].title.includes('(Copy)'));

  const moved = reorderDeckSlide(duped.state, duped.newSlideId, 'down');
  assert.equal(moved.slides[2].id, duped.newSlideId);

  const dragged = moveDeckSlideToIndex(moved, duped.newSlideId, 0);
  assert.equal(dragged.slides[0].id, duped.newSlideId);

  const hidden = toggleSlideHidden(dragged, duped.newSlideId);
  assert.equal(getPresentableSlides(hidden.slides).length, 6);

  const deleted = deleteDeckSlide(hidden, duped.newSlideId);
  assert.equal(deleted.slides.length, 6);

  const hydrated = hydrateDeckState(
    makeMockScene({ id: 'scene_deck_1', appType: 'deck', studioData: { deck: deleted } })
  );
  assert.equal(hydrated.slides.length, 6);
});

test('Presenter build-step sequencer steps through metrics/bullets and skips hidden slides', () => {
  const state = createDefaultDeckState();
  assert.equal(getSlideBuildStepCount(state.slides[0]), 1);
  assert.equal(getSlideBuildStepCount(state.slides[1]), 3);

  const s1 = advancePresenterStep(state.slides, 0, 1, 1);
  assert.deepEqual(s1, { slideIdx: 1, buildStep: 1 });

  const s2 = advancePresenterStep(state.slides, 1, 1, 1);
  assert.deepEqual(s2, { slideIdx: 1, buildStep: 2 });

  const s3 = advancePresenterStep(state.slides, 1, 3, 1);
  assert.deepEqual(s3, { slideIdx: 2, buildStep: 1 });

  const back = advancePresenterStep(state.slides, 2, 1, -1);
  assert.deepEqual(back, { slideIdx: 1, buildStep: 3 });
});

test('Live Calque Portal resolver reads live Plan board metrics, poll voting increments, and AI Storyteller compiles slides', () => {
  const planState = createDefaultPlanState();
  const planScene = makeMockScene({
    id: 'scene_plan_live',
    title: 'Q3 Platform Roadmap',
    appType: 'plan',
    studioData: { plan: planState },
  });

  const summary = resolveLivePortalSummary(planScene);
  assert.ok(summary);
  assert.equal(summary!.appName, 'Plan');
  assert.ok(summary!.headlineStats[0].includes('work items'));
  assert.ok(!summary!.headlineStats[2].startsWith('0 pts'), `Expected non-zero total pts, got ${summary!.headlineStats[2]}`);
  assert.ok(summary!.previewItems.length >= 3);
  assert.ok(
    !summary!.previewItems.some((p) => p.meta.includes('Wundefined') || p.meta.includes('undefined pts')),
    'Portal preview items must compute real week bounds and points'
  );
  assert.ok(summary!.previewItems.some((p) => p.label.includes('◆')));

  const base = createDefaultDeckState();
  const linked = attachPortalToSlide(base, 'ds_3', planScene.id, 'Live Q3 Roadmap');
  assert.equal(linked.slides[2].portal?.sceneId, planScene.id);

  const beforeVotes = linked.slides[3].poll!.options[0].votes;
  const voted = voteDeckSlidePoll(linked, 'ds_4', 'po_1');
  assert.equal(voted.slides[3].poll!.options[0].votes, beforeVotes + 1);

  const aiDeck = generateDeckFromWorkspaceScenes('Board Update', [planScene], 'scene_deck_self');
  assert.ok(aiDeck.slides.length >= 3);
  assert.equal(aiDeck.slides[1].portal?.sceneId, planScene.id);
});

test('Real OOXML binary .pptx export and import preserves slides, headlines, and speaker notes', () => {
  const original = createDefaultDeckState('growth-metrics-charts');
  const bytes = exportDeckToPptxBytes('Q3 Growth Deck', original, []);
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes[0], 0x50); // 'P'
  assert.equal(bytes[1], 0x4b); // 'K'

  const reimported = importPptxBytesToDeck(bytes, 'Q3 Growth Deck.pptx');
  assert.equal(reimported.slides.length, original.slides.length);
  assert.equal(reimported.slides[0].title, original.slides[0].title);
  assert.ok(reimported.slides[0].speakerNotes.includes('topline NDR'));
  assert.equal(reimported.slides[1].title, original.slides[1].title);
});

test('Slash commands, Chart CSV parser, Word Cloud layout/moderation, Readability Audit, and Engagement Export work deterministically', () => {
  let state = createDefaultDeckState();

  // Slash command inserts chart & word-cloud slides
  const addedChart = applySlashCommand(state, '/chart', 'ds_1');
  state = addedChart.state;
  const chartSlide = state.slides.find((s) => s.id === addedChart.newSlideId)!;
  assert.equal(chartSlide.layout, 'chart');
  assert.ok(chartSlide.chartData && chartSlide.chartData.rows.length >= 3);

  const parsedCsv = parseChartCsv('Quarter,ARR,NDR\nQ1,120,115\nQ2,185,124', 'line');
  assert.equal(parsedCsv.chartType, 'line');
  assert.deepEqual(parsedCsv.seriesNames, ['ARR', 'NDR']);
  assert.equal(parsedCsv.rows[1].values[0], 185);
  assert.ok(serializeChartCsv(parsedCsv).includes('Q2, 185, 124'));

  // Slash word cloud + submission + moderation
  const addedWc = applySlashCommand(state, '/wordcloud', addedChart.newSlideId);
  state = addedWc.state;
  state = submitWordCloudEntry(state, addedWc.newSlideId, 'Velocity');
  state = submitWordCloudEntry(state, addedWc.newSlideId, 'Velocity');
  state = toggleWordCloudHidden(state, addedWc.newSlideId, 'Velocity');
  const wcSlide = state.slides.find((s) => s.id === addedWc.newSlideId)!;
  const tokens = computeWordCloudLayout(wcSlide.wordCloudEntries || []);
  assert.ok(!tokens.some((t) => t.word === 'Velocity'));

  // Slash rating scale
  const addedRating = applySlashCommand(state, '/rating', addedWc.newSlideId);
  state = voteDeckSlidePoll(addedRating.state, addedRating.newSlideId, `${addedRating.newSlideId}_r5`);
  const ratedSlide = state.slides.find((s) => s.id === addedRating.newSlideId)!;
  assert.equal(ratedSlide.poll?.kind, 'rating');

  // Engagement export
  const csv = exportEngagementToCsv('Pulse Check', state.slides, [
    {
      id: 'qa_1',
      author: 'Alex',
      text: 'When is SSO live?',
      upvotes: 7,
      pinned: true,
      createdAt: '2026-12-15T12:00:00Z',
    },
  ]);
  assert.ok(csv.includes('Audience Q&A'));
  assert.ok(csv.includes('When is SSO live?'));
  const mdEng = exportEngagementToMarkdown('Pulse Check', state.slides, []);
  assert.ok(mdEng.includes('Word Cloud'));

  // Readability audit catches dense slide & missing notes
  const noisy = createDefaultDeckState();
  noisy.slides[0].bullets = [new Array(75).fill('word').join(' ')];
  noisy.slides[1].speakerNotes = '';
  const issues = auditDeckReadability(noisy);
  assert.ok(issues.some((i) => i.id.startsWith('ri_words_')));
  assert.ok(issues.some((i) => i.id.startsWith('ri_notes_')));
});

test('QR Code SVG generator and Markdown / Standalone HTML deck exports emit valid artifacts', () => {
  const matrix = generateQrMatrix('https://calque.app/deck-live/demo123');
  assert.ok(matrix.length >= 21);
  // Verify top-left finder pattern center (2,2) is dark
  assert.equal(matrix[2][2], true);
  assert.equal(matrix[1][1], false);

  const svg = buildQrSvgString('https://calque.app/deck-live/demo123');
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('<rect'));

  const state = createDefaultDeckState();
  const html = exportDeckToStandaloneHtml('Q3 Review', state, []);
  assert.ok(html.includes('<!doctype html>'));
  assert.ok(html.includes('From Strategy to Shipped Architecture'));

  const md = exportDeckToMarkdownHandout('Q3 Review', state);
  const reimportedMd = importMarkdownToDeck(md);
  assert.equal(reimportedMd.slides.length, state.slides.length);
  assert.equal(reimportedMd.slides[0].title, state.slides[0].title);

  const preview = syncDeckToPreviewElements('Q3 Review', state);
  assert.ok(preview.length >= 6);
});
