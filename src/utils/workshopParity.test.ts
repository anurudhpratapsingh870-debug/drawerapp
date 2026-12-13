import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDotVoteToElement,
  buildVotingLeaderboard,
  createSiblingStickyElement,
  createSmartStickyElement,
  getHiddenSectionChildIds,
  sortOrClusterStickiesIntoSections,
  summarizeWorkshopStickiesLocally,
  wrapSelectionInSection,
} from './workspaceModeEngine';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';

test('createSiblingStickyElement places non-overlapping sibling rightward and wraps below when row is full', () => {
  const s1 = {
    ...createSmartStickyElement({ x: 190, y: 184 }, 'light', {
      text: 'Idea 1',
      authorName: 'Maya',
      colorId: 'mint',
    }),
    width: 180,
    height: 168,
    x: 100,
    y: 100,
  };
  const s2 = createSiblingStickyElement(s1, [s1], 'light');
  assert.equal(s2.type, 'sticky');
  assert.equal(s2.authorName, 'Maya');
  assert.equal(s2.backgroundColor, s1.backgroundColor);
  assert.ok(s2.x >= s1.x + s1.width, 'Sibling should spawn to the right');
  assert.equal(s2.y, s1.y);

  // Fill 3 more spots to the right so rightward search saturates and wraps below s1
  const s3 = createSiblingStickyElement(s1, [s1, s2], 'light');
  const s4 = createSiblingStickyElement(s1, [s1, s2, s3], 'light');
  const wrapped = createSiblingStickyElement(s1, [s1, s2, s3, s4], 'light');
  assert.equal(wrapped.x, s1.x);
  assert.ok(wrapped.y >= s1.y + s1.height, '5th sibling wraps cleanly below source sticky');
});

test('wrapSelectionInSection wraps selected items in a background section container', () => {
  const a = createSmartStickyElement({ x: 220, y: 240 }, 'light', { text: 'Sticky A' });
  const b = createSmartStickyElement({ x: 440, y: 260 }, 'light', { text: 'Sticky B' });
  assert.equal(wrapSelectionInSection([a, b], [], 'light'), null);

  const res = wrapSelectionInSection([a, b], [a.id, b.id], 'light', 'Sprint Highlights');
  assert.ok(res);
  assert.equal(res.section.type, 'frame');
  assert.equal(res.section.frameStyle, 'section');
  assert.equal(res.section.frameName, 'Sprint Highlights');
  assert.equal(res.elements[0].id, res.section.id);

  const sb = getNormalizedBounds(res.section);
  const ab = getNormalizedBounds(a);
  const bb = getNormalizedBounds(b);
  assert.ok(sb.minX < ab.minX && sb.minY < ab.minY);
  assert.ok(sb.maxX > bb.maxX && sb.maxY > bb.maxY);
});

test('getHiddenSectionChildIds hides elements inside collapsed sections only', () => {
  const collapsed = createExcalidrawElement({
    type: 'frame',
    frameStyle: 'section',
    frameName: 'Secret Ideas',
    x: 0,
    y: 0,
    width: 400,
    height: 360,
    sectionCollapsed: true,
  });
  const expanded = createExcalidrawElement({
    type: 'frame',
    frameStyle: 'section',
    frameName: 'Open Ideas',
    x: 500,
    y: 0,
    width: 400,
    height: 360,
    sectionCollapsed: false,
  });
  const insideCollapsed = createSmartStickyElement({ x: 160, y: 160 }, 'light', { text: 'Hidden card' });
  const insideExpanded = createSmartStickyElement({ x: 660, y: 160 }, 'light', { text: 'Visible card' });

  const hidden = getHiddenSectionChildIds([collapsed, expanded, insideCollapsed, insideExpanded]);
  assert.equal(hidden.has(insideCollapsed.id), true);
  assert.equal(hidden.has(insideExpanded.id), false);
  assert.equal(hidden.has(collapsed.id), false);
});

test('sortOrClusterStickiesIntoSections groups stickies cleanly into real sections by color, votes, author, and sentiment', () => {
  const y1 = createSmartStickyElement({ x: 200, y: 180 }, 'light', { text: 'Shipped fast deploy', authorName: 'Maya', colorId: 'butter' });
  const y2 = createSmartStickyElement({ x: 420, y: 200 }, 'light', { text: 'Pain point with lag', authorName: 'Alex', colorId: 'coral' });
  const y3 = applyDotVoteToElement(
    applyDotVoteToElement(
      applyDotVoteToElement(
        createSmartStickyElement({ x: 640, y: 220 }, 'light', { text: 'Automate checklist', authorName: 'Maya', colorId: 'butter' }),
        1,
        '#6366F1'
      ),
      1,
      '#10B981'
    ),
    1,
    '#F59E0B'
  );

  const byColor = sortOrClusterStickiesIntoSections([y1, y2, y3], [], 'color', 'light');
  assert.equal(byColor.movedCount, 3);
  assert.equal(byColor.clusterCount, 2);
  const clusterSections = byColor.elements.filter((e) => e.name === '__velum_cluster_section__');
  assert.equal(clusterSections.length, 2);
  assert.ok(clusterSections.every((s) => s.type === 'frame' && s.frameStyle === 'section'));
  assert.ok(clusterSections.some((s) => s.frameName?.startsWith('Butter Yellow')));
  assert.ok(clusterSections.some((s) => s.frameName?.startsWith('Coral Rose')));
  assert.equal(clusterSections.some((s) => s.frameName?.startsWith('General')), false);

  // Full-board clustering removes stale empty sections so columns never overlap old containers
  const staleSec = createExcalidrawElement({
    type: 'frame',
    frameStyle: 'section',
    frameName: 'Old Column',
    x: 100,
    y: 100,
    width: 300,
    height: 300,
  });
  const seedMint = createSmartStickyElement({ x: 200, y: 180 }, 'light', {
    text: 'Shipped early',
    backgroundColor: '#A7F3D0',
  });
  const seedYellow = createSmartStickyElement({ x: 500, y: 180 }, 'light', {
    text: 'Great pairing',
    backgroundColor: '#FFE066',
  });
  const cleanFull = sortOrClusterStickiesIntoSections([staleSec, seedMint, seedYellow], [], 'color', 'light');
  assert.equal(cleanFull.elements.some((e) => e.id === staleSec.id), false);
  assert.ok(cleanFull.elements.some((e) => e.frameName === 'Mint (1)'));
  assert.ok(cleanFull.elements.some((e) => e.frameName === 'Butter Yellow (1)'));

  // Idempotent re-cluster by author should replace cluster sections without duplicating
  const byAuthor = sortOrClusterStickiesIntoSections(byColor.elements, [], 'author', 'dark');
  assert.equal(byAuthor.clusterCount, 2);
  assert.equal(byAuthor.elements.filter((e) => e.name === '__velum_cluster_section__').length, 2);

  const byVotes = sortOrClusterStickiesIntoSections(byAuthor.elements, [], 'votes', 'light');
  assert.equal(byVotes.clusterCount, 2);

  const bySentiment = sortOrClusterStickiesIntoSections(byVotes.elements, [], 'sentiment', 'light');
  assert.equal(bySentiment.clusterCount, 3);
});

test('buildVotingLeaderboard ranks voted stickies accurately and summarizes board', () => {
  const sA = applyDotVoteToElement(
    applyDotVoteToElement(createSmartStickyElement({ x: 100, y: 80 }, 'light', { text: 'Build automated tests' }), 1, '#6366F1'),
    1,
    '#10B981'
  );
  const sB = applyDotVoteToElement(createSmartStickyElement({ x: 340, y: 80 }, 'light', { text: 'Ship 1-click export' }), 1, '#F59E0B');
  const sC = createSmartStickyElement({ x: 580, y: 80 }, 'light', { text: 'Zero-downtime deploy' });

  const board = buildVotingLeaderboard([sB, sC, sA]);
  assert.equal(board.totalVotes, 3);
  assert.equal(board.entries.length, 2);
  assert.equal(board.entries[0].elementId, sA.id);
  assert.equal(board.entries[0].rank, 1);
  assert.equal(board.entries[0].votes, 2);
  assert.equal(board.entries[1].elementId, sB.id);
  assert.equal(board.entries[1].rank, 2);

  const summary = summarizeWorkshopStickiesLocally([sA, sB, sC]);
  assert.equal(summary.stickyCount, 3);
  assert.equal(summary.topVoted[0], 'Build automated tests');
  assert.ok(summary.summaryText.includes('Workshop Synthesis (3 stickies)'));
});
