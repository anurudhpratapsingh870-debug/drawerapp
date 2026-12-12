import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MODE_AESTHETIC_PRESETS,
  WORKSHOP_REACTION_STAMPS,
  WORKSHOP_STICKY_PALETTE,
  applyDotVoteToElement,
  clusterStickiesByColor,
  createChecklistCardElement,
  createKanbanBoard3Col,
  createPrioritizationMatrix2x2,
  createSectionHeaderBannerElement,
  createSmartStickyElement,
  createUserJourneyCardElement,
  cycleStickyColor,
  rankWorkshopElementsByVotes,
  toggleChecklistCardItem,
} from './workspaceModeEngine';
import { CANVAS_TEMPLATES } from './canvasTemplates';
import { getNormalizedBounds } from './excalidrawEngine';

test('Workshop visual identity uses locked modern light (#FAFAFB / #2563EB) and Pro Dark (#0E1014)', () => {
  const ws = MODE_AESTHETIC_PRESETS.workshop;
  assert.equal(ws.light.canvasBg, '#FAFAFB');
  assert.equal(ws.light.accentColor, '#2563EB');
  assert.equal(ws.light.gridStyle, 'dots');
  assert.equal(ws.dark.canvasBg, '#0E1014');
  assert.equal(ws.dark.gridStyle, 'dots');
});

test('Workshop sticky palette provides 6 pastel colors in Light & Dark and supports quick color-cycle', () => {
  assert.equal(WORKSHOP_STICKY_PALETTE.length, 6);
  const labels = WORKSHOP_STICKY_PALETTE.map((c) => c.label);
  assert.ok(labels.includes('Butter Yellow'));
  assert.ok(labels.includes('Mint'));
  assert.ok(labels.includes('Coral Rose'));
  assert.ok(labels.includes('Sky'));
  assert.ok(labels.includes('Lavender'));

  const sticky = createSmartStickyElement({ x: 300, y: 200 }, 'light', { colorId: 'butter', authorName: 'Maya' });
  assert.equal(sticky.type, 'sticky');
  assert.equal(sticky.backgroundColor, '#FEF3C7');
  assert.equal(sticky.authorName, 'Maya');
  assert.equal(sticky.borderRadius, 4);

  const cycled = cycleStickyColor(sticky, 'light');
  assert.equal(cycled.backgroundColor, '#DCFCE7');

  const darkSticky = createSmartStickyElement({ x: 300, y: 200 }, 'dark', { colorId: 'coral' });
  assert.equal(darkSticky.backgroundColor, '#3B1A24');
  assert.equal(darkSticky.textColor, '#F3F4F6');
});

test('Workshop Kit insertables create editable 2x2 Matrix with X/Y axes, 3-col Kanban board, Journey Stage, Action Card, Section Banner, and 5 Reaction Stamps', () => {
  const matrix = createPrioritizationMatrix2x2({ x: 500, y: 400 }, 'light');
  const quadrants = matrix.filter((el) => el.shapeVariant === 'matrix-2x2');
  const axes = matrix.filter((el) => el.type === 'text');
  assert.equal(quadrants.length, 4);
  assert.equal(axes.length, 4);
  assert.ok(quadrants.every((q) => !q.locked), 'Matrix quadrants must be editable (unlocked)');

  const kanban = createKanbanBoard3Col({ x: 500, y: 400 }, 'light');
  const cols = kanban.filter((el) => el.type === 'frame');
  const stickies = kanban.filter((el) => el.type === 'sticky');
  assert.equal(cols.length, 3);
  assert.equal(stickies.length, 3);

  const journey = createUserJourneyCardElement({ x: 200, y: 200 }, 'light');
  assert.equal(journey.shapeVariant, 'journey-card');
  assert.ok(journey.stageEmotion && journey.stageTouchpoint && journey.stagePainPoint);

  const action = createChecklistCardElement({ x: 200, y: 200 }, 'light', 'Ship Q2 Beta', 'P0', 'Alex');
  assert.equal(action.ownerName, 'Alex');
  const toggled = toggleChecklistCardItem(action, 1);
  assert.equal(toggled.checklistItems?.[1].checked, true);

  const banner = createSectionHeaderBannerElement({ x: 200, y: 200 }, 'light');
  assert.equal(banner.shapeVariant, 'section-banner');

  assert.deepEqual([...WORKSHOP_REACTION_STAMPS], ['🔥', '💡', '❤️', '👍', '🎯']);
});

test('Auto-Cluster by Color arranges stickies by pastel color with zero overlap and clean spacing', () => {
  const s1 = createSmartStickyElement({ x: 100, y: 100 }, 'light', { colorId: 'butter' });
  const s2 = createSmartStickyElement({ x: 110, y: 110 }, 'light', { colorId: 'mint' });
  const s3 = createSmartStickyElement({ x: 120, y: 120 }, 'light', { colorId: 'butter' });
  const s4 = createSmartStickyElement({ x: 130, y: 130 }, 'light', { colorId: 'coral' });

  const clustered = clusterStickiesByColor([s1, s2, s3, s4], [s1.id, s2.id, s3.id, s4.id]);
  assert.equal(clustered.clusterCount, 3);
  assert.equal(clustered.movedCount, 4);

  const movedStickies = clustered.elements.filter((el) => el.type === 'sticky');
  for (let i = 0; i < movedStickies.length; i++) {
    const bi = getNormalizedBounds(movedStickies[i]);
    for (let j = i + 1; j < movedStickies.length; j++) {
      const bj = getNormalizedBounds(movedStickies[j]);
      const overlaps =
        bi.minX < bj.maxX && bi.maxX > bj.minX && bi.minY < bj.maxY && bi.maxY > bj.minY;
      assert.equal(overlaps, false, 'Clustered stickies must have zero overlap');
    }
  }
});

test('Dot-Voting casts votes, ranks top winners accurately, and resets cleanly', () => {
  let a = createSmartStickyElement({ x: 100, y: 100 }, 'light', { text: 'Idea A' });
  let b = createSmartStickyElement({ x: 340, y: 100 }, 'light', { text: 'Idea B' });
  a = applyDotVoteToElement(a, 1);
  b = applyDotVoteToElement(b, 1);
  b = applyDotVoteToElement(b, 1);
  b = applyDotVoteToElement(b, 1);

  const ranked = rankWorkshopElementsByVotes([a, b]);
  assert.deepEqual(ranked.winnerIds, [b.id]);

  const resetB = applyDotVoteToElement(b, 0);
  assert.equal(resetB.votes, 0);
  assert.equal(resetB.voteDots?.length, 0);
});

test('Workshop-first Templates include all 4 distinct starter boards', () => {
  const wsTemplates = CANVAS_TEMPLATES.filter((t) => t.category === 'workshop');
  const titles = wsTemplates.map((t) => t.title);
  assert.equal(wsTemplates.length, 4);
  assert.ok(titles.includes('Sprint Retrospective'));
  assert.ok(titles.includes('Brainstorm & Dot-Voting Board'));
  assert.ok(titles.includes('2×2 Impact vs. Effort Matrix'));
  assert.ok(titles.includes('Customer Journey Map'));
  for (const tpl of wsTemplates) {
    assert.ok(tpl.previewElements.length >= 5, `Template ${tpl.title} should have rich starter elements`);
  }
});
