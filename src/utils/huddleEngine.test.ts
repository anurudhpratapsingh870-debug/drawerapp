import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBulkStickies,
  magicSortStickies,
  pickReadableInkColor,
  exportStickiesToMarkdown,
  detectBulkStickyColumns,
  classifyStickyIn2x2Quadrant,
  compute2x2QuadrantCounts,
  createCursorChatBubble,
  pruneExpiredCursorChats,
  canUserUnlockElement,
  setFacilitatorLock,
  createWorkshopDocElement,
  createAlignmentScaleElement,
  drawIcebreakerCard,
  createIcebreakerWithReplySpaces,
  isStickyHiddenByPrivateBrainstorm,
  getVisibleVoteCount,
  isElementInBoxCenterOrOverlap,
} from './huddleEngine';
import { resolveAlignmentScoreFromX } from './workshopCanvasRenderer';

describe('huddleEngine - Bulk Sticky Parser', () => {
  it('parses multi-line text into a grid of sticky elements', () => {
    const input = `Idea One\nIdea Two\nIdea Three\nIdea Four\nIdea Five`;
    const stickies = parseBulkStickies(input, {
      originX: 100,
      originY: 200,
      columns: 3,
      author: 'Alex',
    });

    assert.equal(stickies.length, 5);
    assert.equal(stickies[0].text, 'Idea One');
    assert.equal(stickies[0].author, 'Alex');
    assert.equal(stickies[0].shapeVariant, 'sticky');
    assert.equal(stickies[0].x, 100);
    assert.equal(stickies[0].y, 200);

    // 4th item wraps to row 1
    assert.equal(stickies[3].text, 'Idea Four');
    assert.equal(stickies[3].x, 100);
    assert.ok(stickies[3].y > 200);
  });

  it('handles CSV and TSV formatted rows and honors explicit defaultColor', () => {
    const tsv = `First Column\tExtra Data\nSecond Row\tMore Data`;
    const stickies = parseBulkStickies(tsv, { defaultColor: '#fbcfe8' });
    assert.equal(stickies.length, 2);
    assert.equal(stickies[0].text, 'First Column');
    assert.equal(stickies[1].text, 'Second Row');
    assert.equal(stickies[0].backgroundColor, '#fbcfe8');
    assert.equal(stickies[1].backgroundColor, '#fbcfe8');

    const rainbow = parseBulkStickies(tsv, { defaultColor: 'rainbow' });
    assert.notEqual(rainbow[0].backgroundColor, rainbow[1].backgroundColor);
  });
});

describe('huddleEngine - Magic Sort & Cluster', () => {
  it('sorts stickies by color and creates group headers', () => {
    const stickies: any[] = [
      { id: '1', backgroundColor: '#fef08a', text: 'Yellow 1', width: 180, height: 180, version: 1 },
      { id: '2', backgroundColor: '#bbf7d0', text: 'Green 1', width: 180, height: 180, version: 1 },
      { id: '3', backgroundColor: '#fef08a', text: 'Yellow 2', width: 180, height: 180, version: 1 },
    ];

    const { updatedStickies, headers } = magicSortStickies(stickies, 'color');

    assert.equal(headers.length, 2); // 2 color groups
    assert.equal(updatedStickies.length, 3);
    assert.ok(headers[0].text?.includes('('));
    assert.equal(updatedStickies[0].angle, 0); // straightened
  });

  it('sorts stickies by author and case-insensitive tags with dynamic column spacing', () => {
    const stickies: any[] = [
      { id: '1', author: 'Sarah', text: '#Frontend Redesign checkout', width: 320, height: 180 },
      { id: '2', author: 'Liam', text: '#backend Cache invalidation', width: 180, height: 180 },
      { id: '3', author: 'Sarah', text: '#frontend Polish mobile dock', width: 180, height: 180 },
      { id: '4', author: 'Maya', text: 'No hashtag idea', width: 180, height: 180 },
    ];

    const byAuthor = magicSortStickies(stickies, 'author');
    assert.equal(byAuthor.headers.length, 3); // Sarah, Liam, Maya

    const byTag = magicSortStickies(stickies, 'tag');
    assert.equal(byTag.headers.length, 3); // #frontend (merged), #backend, Untagged
    const frontendHeader = byTag.headers.find((h) => h.text?.toLowerCase().includes('#frontend'));
    assert.ok(frontendHeader?.text?.includes('(2)'));
    assert.ok(byTag.headers.some((h) => h.text?.toLowerCase().includes('untagged (1)')));

    // Column spacing adapts to 320px wide sticky so adjacent columns never overlap
    const sortedHeaders = [...byTag.headers].sort((a, b) => a.x - b.x);
    assert.ok(sortedHeaders[1].x - sortedHeaders[0].x >= 320);
  });
});

describe('huddleEngine - Smart 2x2 Matrix & Affinity Quadrants', () => {
  const matrix = {
    x: 100,
    y: 100,
    width: 600,
    height: 600,
    type: 'impact-effort' as const,
  };

  it('correctly classifies items into Quick Win, Major Bet, Fill-In, Avoid', () => {
    const itemTL = { x: 150, y: 150, width: 100, height: 100 };
    const resTL = classifyStickyIn2x2Quadrant(itemTL, matrix);
    assert.equal(resTL.quadrantKey, 'quick-win');
    assert.equal(resTL.quadrantLabel, 'Quick Win');

    const itemTR = { x: 500, y: 150, width: 100, height: 100 };
    const resTR = classifyStickyIn2x2Quadrant(itemTR, matrix);
    assert.equal(resTR.quadrantKey, 'major-bet');

    const itemBL = { x: 150, y: 500, width: 100, height: 100 };
    const resBL = classifyStickyIn2x2Quadrant(itemBL, matrix);
    assert.equal(resBL.quadrantKey, 'fill-in');

    const itemBR = { x: 500, y: 500, width: 100, height: 100 };
    const resBR = classifyStickyIn2x2Quadrant(itemBR, matrix);
    assert.equal(resBR.quadrantKey, 'avoid');
  });

  it('computes 2x2 quadrant item counts and handles wide stickies cleanly without double counting', () => {
    const stickies: any[] = [
      { id: '1', x: 150, y: 150, width: 100, height: 100, isDeleted: false },
      { id: '2', x: 200, y: 200, width: 100, height: 100, isDeleted: false },
      { id: '3', x: 500, y: 150, width: 100, height: 100, isDeleted: false },
    ];

    const counts = compute2x2QuadrantCounts(stickies, matrix);
    assert.equal(counts['quick-win'], 2);
    assert.equal(counts['major-bet'], 1);

    const cells: any[] = [
      { id: 'q_tl', x: 0, y: 0, width: 320, height: 260 },
      { id: 'q_tr', x: 320, y: 0, width: 320, height: 260 },
    ];
    // Wide 340px sticky mostly in q_tl (>=50% overlap) with edge extending into q_tr
    const wideSticky: any = { id: 'w1', x: 100, y: 40, width: 340, height: 150, isDeleted: false };
    assert.equal(isElementInBoxCenterOrOverlap(wideSticky, cells[0], 0.5), true);
    const cellCounts = compute2x2QuadrantCounts(cells, [wideSticky]);
    assert.equal(cellCounts.get('q_tl'), 1);
    assert.equal(cellCounts.get('q_tr'), 0);
  });
});

describe('huddleEngine - Cursor Chat Ephemeral Bubbles', () => {
  it('creates chat bubble with expiry timestamp', () => {
    const bubble = createCursorChatBubble(
      { id: 'u1', name: 'Jordan', color: '#38bdf8' },
      'Great idea!',
      250,
      300,
      5000
    );

    assert.equal(bubble.userName, 'Jordan');
    assert.equal(bubble.message, 'Great idea!');
    assert.equal(bubble.x, 250);
    assert.equal(bubble.y, 300);
    assert.ok(bubble.expiresAt > bubble.createdAt);
  });

  it('prunes expired bubbles cleanly', () => {
    const now = 10000;
    const bubbles = [
      { id: '1', userId: 'u1', userName: 'A', userColor: '#fff', message: 'Old', x: 0, y: 0, createdAt: 1000, expiresAt: 6000 },
      { id: '2', userId: 'u2', userName: 'B', userColor: '#fff', message: 'New', x: 0, y: 0, createdAt: 9000, expiresAt: 15000 },
    ];

    const active = pruneExpiredCursorChats(bubbles, now);
    assert.equal(active.length, 1);
    assert.equal(active[0].id, '2');
  });
});

describe('huddleEngine - Facilitator Protected Lock', () => {
  it('prevents regular collaborators from unlocking facilitator-locked elements', () => {
    const element: any = { id: 'el1', isLocked: true, facilitatorLocked: true };

    const regularUser = { id: 'u1', name: 'Member', isFacilitator: false, isOwner: false };
    const facilitator = { id: 'u2', name: 'Facilitator', isFacilitator: true };
    const owner = { id: 'u3', name: 'Owner', isOwner: true };

    assert.equal(canUserUnlockElement(element, regularUser), false);
    assert.equal(canUserUnlockElement(element, facilitator), true);
    assert.equal(canUserUnlockElement(element, owner), true);
  });

  it('allows setting facilitator lock only for authorized users', () => {
    const element: any = { id: 'el1', isLocked: false };
    const regularUser = { id: 'u1', name: 'Member', isFacilitator: false };
    const facilitator = { id: 'u2', name: 'Facilitator', isFacilitator: true };

    assert.equal(setFacilitatorLock(element, true, regularUser), null);

    const locked = setFacilitatorLock(element, true, facilitator);
    assert.ok(locked);
    assert.equal(locked.isLocked, true);
    assert.equal((locked as any).facilitatorLocked, true);
  });
});

describe('huddleEngine - Workshop Widgets & Blind Voting Masking', () => {
  it('creates long-form workshop doc card element', () => {
    const doc = createWorkshopDocElement({ x: 400, y: 300 }, 'Sprint Goals');
    assert.ok(doc.id.startsWith('doc_'));
    assert.equal(doc.name, 'Sprint Goals');
    assert.ok(doc.text?.includes('# Sprint Goals'));
    assert.equal(doc.width, 380);
    assert.equal(doc.height, 440);
  });

  it('creates non-overlapping alignment scale widget and snaps pointer X to 1..5 score', () => {
    const elements = createAlignmentScaleElement({ x: 500, y: 400 }, 'How clear is the goal?');
    assert.equal(elements.length, 4); // title, line, minLabel, maxLabel
    const [title, line, minLabel, maxLabel] = elements;
    assert.equal(title.text, 'How clear is the goal?');
    assert.equal(line.type, 'line');
    // Labels must sit cleanly outside the scale track / header without overlapping
    assert.ok(title.y + title.height < line.y);
    assert.ok(minLabel.y > line.y + 40);
    assert.ok(maxLabel.x > minLabel.x + minLabel.width);

    assert.equal(resolveAlignmentScoreFromX(line, line.x), '1');
    assert.equal(resolveAlignmentScoreFromX(line, line.x + line.width / 2), '3');
    assert.equal(resolveAlignmentScoreFromX(line, line.x + line.width), '5');
  });

  it('draws icebreaker cards consistently and spawns grouped reply spaces', () => {
    const card0 = drawIcebreakerCard(0);
    const card1 = drawIcebreakerCard(1);
    assert.ok(card0.length > 10);
    assert.ok(card1.length > 10);
    assert.notEqual(card0, card1);

    const bundle = createIcebreakerWithReplySpaces({ x: 400, y: 400 }, 'light', 'Favorite shortcut?', 3);
    assert.equal(bundle.length, 4); // 1 prompt card + 3 reply stickies
    assert.ok(bundle[0].text?.includes('Favorite shortcut?'));
    assert.equal(bundle[1].shapeVariant, 'sticky');
    assert.deepEqual(bundle[0].groupIds, bundle[1].groupIds);
  });

  it('hides only teammates stickies during Private Blind Mode', () => {
    const mySticky = { type: 'sticky' as const, authorName: 'Alex' };
    const peerSticky = { type: 'rectangle' as const, shapeVariant: 'sticky' as const, authorName: 'Maya' };

    assert.equal(isStickyHiddenByPrivateBrainstorm(mySticky, true, 'Alex'), false);
    assert.equal(isStickyHiddenByPrivateBrainstorm(peerSticky, true, 'Alex'), true);
    assert.equal(isStickyHiddenByPrivateBrainstorm(peerSticky, false, 'Alex'), false);
  });

  it('masks peer votes in Blind Dot-Voting while showing only current user votes', () => {
    const card = { id: 'card_1', votes: 5, voteDots: ['#a', '#b', '#c', '#d', '#e'] };
    assert.equal(
      getVisibleVoteCount(card, { blindMode: true, showWinners: false, myVotesByElement: { card_1: 1 } }),
      1
    );
    assert.equal(
      getVisibleVoteCount(card, { blindMode: true, showWinners: false, myVotesByElement: {} }),
      0
    );
    assert.equal(
      getVisibleVoteCount(card, { blindMode: false, showWinners: true, myVotesByElement: { card_1: 1 } }),
      5
    );
  });
});

describe('huddleEngine - Multi-Column CSV, Contrast, Frames & Markdown Export', () => {
  it('detects multi-column TSV/CSV and maps text, author, tag, color with header skipping', () => {
    const csv = [
      'Note,Author,Tag,Color',
      '"Fix login, fast",Maya,#auth,mint',
      'Improve export speed,Devon,#perf,sky',
    ].join('\n');

    const detected = detectBulkStickyColumns(csv);
    assert.equal(detected.delimiter, 'csv');
    assert.equal(detected.columnCount, 4);
    assert.equal(detected.hasHeaderLikely, true);

    const stickies = parseBulkStickies(csv, {
      mapColumns: true,
      skipHeader: true,
      columns: 2,
    });

    assert.equal(stickies.length, 2);
    assert.ok(stickies[0].text?.includes('Fix login, fast'));
    assert.ok(stickies[0].text?.includes('#auth'));
    assert.equal(stickies[0].author, 'Maya');
    assert.equal(stickies[0].authorName, 'Maya');
    assert.equal(stickies[1].author, 'Devon');
    assert.notEqual(stickies[0].backgroundColor, stickies[1].backgroundColor);
  });

  it('auto-expands height for long notes and picks readable ink contrast', () => {
    const longText = 'Detailed discovery observation '.repeat(8).trim();
    const stickies = parseBulkStickies(`${longText}\nShort note`, {
      columns: 2,
      defaultColor: '#1e293b',
    });

    assert.equal(stickies.length, 2);
    assert.ok(stickies[0].height > stickies[1].height);
    assert.equal(pickReadableInkColor('#1e293b'), '#f8fafc');
    assert.equal(pickReadableInkColor('#fef08a'), '#0f172a');
    assert.equal(stickies[0].textColor, '#f8fafc');
  });

  it('wraps magic sort columns in section frames, names colors, and duplicates multi-tag cards', () => {
    const stickies: any[] = [
      { id: 's1', backgroundColor: '#fef08a', text: 'Audit nav #ux #p0', width: 180, height: 160, votes: 4 },
      { id: 's2', backgroundColor: '#bbf7d0', text: 'Speed up builds #perf', width: 180, height: 160, votes: 1 },
    ];

    const byColor = magicSortStickies(stickies, 'color', { wrapInFrames: true });
    assert.ok(Array.isArray(byColor.frames) && byColor.frames.length === 2);
    assert.ok(byColor.headers.some((h) => h.text?.toUpperCase().includes('SUNNY YELLOW')));
    assert.ok(byColor.previousPositions && byColor.previousPositions.s1);

    const byAllTags = magicSortStickies(stickies, 'tag', { tagStrategy: 'all' });
    assert.equal(byAllTags.headers.length, 3); // #ux, #p0, #perf
    assert.equal(byAllTags.updatedStickies.length, 3); // s1 duplicated into #p0
    const existingIds = new Set(stickies.map((s) => s.id));
    const duplicates = byAllTags.updatedStickies.filter((s) => !existingIds.has(s.id));
    assert.equal(duplicates.length, 1);
  });

  it('exports stickies to Markdown sorted by votes descending with minVotes filter', () => {
    const stickies: any[] = [
      { id: '1', type: 'sticky', text: 'Low vote idea', votes: 1, authorName: 'Alex' },
      { id: '2', type: 'sticky', text: 'Top priority #p0', votes: 5, authorName: 'Maya' },
      { id: '3', type: 'sticky', text: 'Runner up', votes: 3, authorName: 'Priya' },
    ];

    const md = exportStickiesToMarkdown(stickies, { title: 'Retro Top Ideas', minVotes: 2 });
    assert.ok(md.includes('# Retro Top Ideas'));
    assert.ok(md.includes('Top priority #p0'));
    assert.ok(md.includes('Runner up'));
    assert.ok(!md.includes('Low vote idea'));
    assert.ok(md.indexOf('Top priority') < md.indexOf('Runner up'));
  });
});

