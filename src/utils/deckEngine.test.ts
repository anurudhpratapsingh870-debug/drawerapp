import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDeckSlide,
  advancePresenterStep,
  applyDeckAiEditPatch,
  applySlashCommand,
  attachPortalToSlide,
  auditDeckReadability,
  computeDeckSpeakingBudget,
  computeWordCloudLayout,
  createDefaultDeckState,
  deleteDeckSlide,
  duplicateDeckSlide,
  exportDeckToMarkdownHandout,
  exportDeckToPdfBytes,
  exportDeckToPptxBytes,
  exportDeckToStandaloneHtml,
  exportEngagementToCsv,
  exportEngagementToMarkdown,
  extractDeckWorkspaceMetrics,
  generateDeckFromWorkspaceScenes,
  getPresentableSlides,
  getSlideBuildStepCount,
  hydrateDeckState,
  importMarkdownToDeck,
  importPptxBytesToDeck,
  isDarkColorHex,
  moveDeckSlideToIndex,
  parseChartCsv,
  reorderDeckSlide,
  resetDeckSlidePollVotes,
  resolveLivePortalSummary,
  sanitizeDeckSvg,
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
    elements: partial.elements || [],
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

test('Positional kicker numbering, /title slash command, multi-board + Trace AI Storyteller, and multi-page 16:9 PDF export work reliably', () => {
  // 1. Positional slide kicker numbering on insert
  const base = createDefaultDeckState();
  const inserted = addDeckSlide(base, 'metrics', 'ds_1');
  const insertedSlide = inserted.state.slides[1];
  assert.ok(insertedSlide.kicker.startsWith('02 ·'), `Expected positional kicker "02 · ...", got "${insertedSlide.kicker}"`);

  // 2. /title slash command creates a cover slide
  const titled = applySlashCommand(inserted.state, '/title', 'ds_1');
  const titleSlide = titled.state.slides.find((s) => s.id === titled.newSlideId);
  assert.ok(titleSlide);
  assert.equal(titleSlide!.layout, 'title');

  // 3. Enriched resolveLivePortalSummary on architect, workshop, and sketch (Trace)
  const archScene = makeMockScene({
    id: 'scene_arch_1',
    title: 'Core System C4',
    appType: 'architect',
    elements: [
      { id: 'a1', type: 'rectangle', x: 0, y: 0, width: 100, height: 60 } as never,
      { id: 'a2', type: 'arrow', x: 0, y: 0, width: 50, height: 10 } as never,
    ],
    studioData: {
      architect: {
        activePageId: 'pg1',
        pages: [{ id: 'pg1', name: 'Context', elements: [{ id: 'n1', label: 'API Gateway' }] }],
      },
    } as never,
  });
  const workshopScene = makeMockScene({
    id: 'scene_wk_1',
    title: 'Sprint Retro',
    appType: 'workshop',
    elements: [{ id: 'w1', type: 'sticky', x: 0, y: 0, width: 100, height: 100, text: 'Ship faster' } as never],
    studioData: { workshop: { dotVotes: { w1: ['u1', 'u2'] } } } as never,
  });
  const traceScene = makeMockScene({
    id: 'scene_trace_1',
    title: 'Checkout Wireframe Trace',
    appType: 'sketch',
    elements: [
      { id: 't1', type: 'rectangle', x: 0, y: 0, width: 120, height: 80 } as never,
      { id: 't2', type: 'text', x: 10, y: 10, width: 80, height: 20, text: 'Payment Flow' } as never,
      { id: 't3', type: 'arrow', x: 120, y: 40, width: 40, height: 0 } as never,
    ],
  });

  const archSummary = resolveLivePortalSummary(archScene)!;
  const wkSummary = resolveLivePortalSummary(workshopScene)!;
  const traceSummary = resolveLivePortalSummary(traceScene)!;
  assert.equal(archSummary.appName, 'Schema');
  assert.equal(wkSummary.appName, 'Huddle');
  assert.equal(traceSummary.appName, 'Trace');
  assert.ok(traceSummary.previewItems.some((p) => p.label.includes('Payment Flow')));

  // 4. AI Storyteller respects explicit selectedBoardIds including Trace and >3 boards
  const planScene = makeMockScene({
    id: 'scene_plan_ai',
    title: 'Roadmap',
    appType: 'plan',
    studioData: { plan: createDefaultPlanState() },
  });
  const storyDeck = generateDeckFromWorkspaceScenes(
    'Multi-Board Exec Readout',
    [archScene, workshopScene, traceScene, planScene],
    'scene_deck_self',
    [archScene.id, workshopScene.id, traceScene.id, planScene.id]
  );
  const portalIds = storyDeck.slides.map((s) => s.portal?.sceneId).filter(Boolean);
  assert.equal(portalIds.length, 4);
  assert.ok(portalIds.includes('scene_trace_1'));

  // 5. Real multi-page 16:9 vector PDF export skips hidden slides and writes valid PDF structure
  const hiddenState = toggleSlideHidden(base, base.slides[4].id);
  const pdfBytes = exportDeckToPdfBytes('Exec Brief', hiddenState, [traceScene]);
  const pdfText = Buffer.from(pdfBytes).toString('latin1');
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('/Type /Pages'));
  assert.ok(pdfText.includes('/Count 4'));
  assert.ok(pdfText.includes('/MediaBox [0 0 960 540]'));
  assert.ok(pdfText.includes('xref'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));

  // 6. Dark Trace portal hex luminance detection ensures light foreground contrast
  assert.equal(isDarkColorHex('#111827'), true);
  assert.equal(isDarkColorHex('#18181b'), true);
  assert.equal(isDarkColorHex('#000'), true);
  assert.equal(isDarkColorHex('rgb(15, 23, 42)'), true);
  assert.equal(isDarkColorHex('#dceeb1'), false);
  assert.equal(isDarkColorHex('#ffffff'), false);
  assert.equal(isDarkColorHex('transparent'), false);
});

test('AI-native Deck helpers sanitize SVG, compute speaking budget, reset poll votes, extract workspace metrics, and apply AI edit patches safely', () => {
  // 1. sanitizeDeckSvg strips dangerous tags, handlers, and JS URIs
  const dirtySvg =
    '<svg viewBox="0 0 100 40" onload="alert(1)"><script>alert(2)</script><foreignObject><div>bad</div></foreignObject><a href="javascript:alert(3)"><rect width="100" height="40" onclick="evil()" fill="#111" /></a></svg>';
  const cleanSvg = sanitizeDeckSvg(dirtySvg);
  assert.ok(cleanSvg.startsWith('<svg'));
  assert.ok(!/script/i.test(cleanSvg));
  assert.ok(!/foreignObject/i.test(cleanSvg));
  assert.ok(!/onload|onclick/i.test(cleanSvg));
  assert.ok(!/javascript:/i.test(cleanSvg));
  assert.equal(sanitizeDeckSvg('<div>not an svg</div>'), '');

  // 2. computeDeckSpeakingBudget skips hidden slides and formats total duration
  const base = createDefaultDeckState();
  base.slides[0].speakerNotes = new Array(130).fill('word').join(' '); // 60s @ 130 WPM
  base.slides[1].speakerNotes = new Array(65).fill('word').join(' '); // 30s
  base.slides[2].hidden = true;
  const budget = computeDeckSpeakingBudget(base.slides, 130);
  assert.equal(budget.perSlide.length, base.slides.length - 1);
  assert.equal(budget.perSlide[0].seconds, 60);
  assert.equal(budget.perSlide[1].seconds, 30);
  assert.ok(budget.totalWords >= 195);
  assert.ok(budget.formattedTotal.includes('m'));

  // 3. resetDeckSlidePollVotes zeroes votes and clears word cloud entries
  let withVotes = voteDeckSlidePoll(base, 'ds_4', 'po_1');
  withVotes = submitWordCloudEntry(withVotes, 'ds_4', 'Focus');
  assert.ok((withVotes.slides[3].poll?.options[0].votes || 0) > 0);
  assert.equal(withVotes.slides[3].wordCloudEntries?.length, 1);
  const reset = resetDeckSlidePollVotes(withVotes, 'ds_4');
  assert.equal(reset.slides[3].poll?.options[0].votes, 0);
  assert.equal(reset.slides[3].poll?.revealed, false);
  assert.equal(reset.slides[3].wordCloudEntries?.length, 0);

  // 4. extractDeckWorkspaceMetrics summarizes Plan/Schema/Atlas/Frame scenes
  const summary = extractDeckWorkspaceMetrics([
    makeMockScene({
      id: 'p1',
      title: 'FY27 Plan',
      appType: 'plan',
      studioData: {
        plan: { issues: [{ status: 'done', arrImpact: 120000 }, { status: 'todo', arrImpact: 80000 }] },
      } as never,
    }),
    makeMockScene({
      id: 's1',
      title: 'Core Schema',
      appType: 'architect',
      studioData: {
        schema: { nodes: [{ name: 'API', monthlyCost: 450 }, { name: 'DB', monthlyCost: 850 }] },
      } as never,
    }),
    makeMockScene({
      id: 'a1',
      title: 'SRE Atlas',
      appType: 'atlas',
      studioData: {
        atlas: { nodes: [{ title: 'Edge', healthStatus: 'outage', monthlyCostUsd: 300 }] },
      } as never,
    }),
    makeMockScene({
      id: 'f1',
      title: 'Mobile App',
      appType: 'frame',
      studioData: {
        frame: { artboards: [{ name: 'Home' }, { name: 'Checkout' }] },
      } as never,
    }),
    makeMockScene({ id: 'self', title: 'Current Deck', appType: 'deck' }),
  ], 'self');
  assert.ok(summary.includes('Plan "FY27 Plan": 2 issues (1 done), $200k ARR impact'));
  assert.ok(summary.includes('Schema "Core Schema": 2 nodes, ~$1300/mo'));
  assert.ok(summary.includes('Atlas "SRE Atlas": 1 nodes, 1 outage, $300/mo'));
  assert.ok(summary.includes('Frame "Mobile App": 2 screens (Home, Checkout)'));
  assert.ok(!summary.includes('Current Deck'));

  // 5. applyDeckAiEditPatch supports update/add/remove, sanitizes SVG, and blocks deleting last slide
  const patched = applyDeckAiEditPatch(
    base,
    {
      summary: 'Tighten intro and add architecture slide',
      updateSlides: [
        {
          id: 'ds_1',
          title: 'Crisp Executive Headline',
          tableData: { headers: ['Phase', 'Owner'], rows: [['Q1', 'Platform']] },
          customSvg: dirtySvg,
        },
      ],
      addSlides: [
        {
          layout: 'metrics',
          title: 'AI Growth Snapshot',
          metrics: [{ label: 'NRR', value: '128%', delta: '+6 pts' }],
          customSvg: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" onclick="x()"/></svg>',
        },
      ],
      removeSlideIds: ['ds_5'],
    },
    'ds_1'
  );
  assert.equal(patched.delta.updatedSlides, 1);
  assert.equal(patched.delta.addedSlides, 1);
  assert.equal(patched.delta.removedSlides, 1);
  assert.equal(patched.nextState.slides[0].title, 'Crisp Executive Headline');
  assert.deepEqual(patched.nextState.slides[0].tableData?.headers, ['Phase', 'Owner']);
  assert.ok(!/script|onload|onclick/i.test(patched.nextState.slides[0].customSvg || ''));
  assert.equal(patched.nextState.slides[1].title, 'AI Growth Snapshot');
  assert.ok(!/onclick/i.test(patched.nextState.slides[1].customSvg || ''));

  const singleSlide = { ...base, slides: [base.slides[0]] };
  const blockedDelete = applyDeckAiEditPatch(singleSlide, {
    summary: 'Attempt remove last slide',
    removeSlideIds: [base.slides[0].id],
  });
  assert.equal(blockedDelete.nextState.slides.length, 1);
  assert.equal(blockedDelete.delta.removedSlides, 0);
});

