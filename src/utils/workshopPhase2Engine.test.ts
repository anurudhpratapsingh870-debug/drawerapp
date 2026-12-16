import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PLANNING_POKER_DECK,
  addCardToKanbanColumn,
  addTimelineBar,
  applyPokerEstimateToElements,
  applyRiceScoreToElement,
  computePokerSummary,
  computeRiceScore,
  computeTableColumnSummaries,
  createInteractiveKanbanBoard,
  createInteractiveTimelineElement,
  createRicePrioritizationTable,
  cycleTimelineBarStatus,
  getKanbanColumnsStatus,
  getVisibleTableRowIndices,
  hitTestTableColumnDivider,
  hitTestTimelineWidget,
  parseSpreadsheetClipboardToTableData,
  resizeTableColumnWidths,
  setKanbanColumnWipLimit,
  shiftTimelineBar,
  snapDraggedCardsToKanbanColumns,
  toggleTimelineScale,
} from './workshopPhase2Engine';
import { createSmartStickyElement } from './workspaceModeEngine';
import { createWorkshopTableElement } from './workshopProEngine';
import {
  applyMentionSuggestion,
  detectActiveMentionQuery,
  parseRichTextBlocks,
  toggleHeadingPrefixInText,
} from './richTextEngine';

describe('workshopPhase2Engine', () => {
  it('creates an interactive Kanban board, snaps moved cards into columns, and flags WIP limit overages', () => {
    const board = createInteractiveKanbanBoard({ x: 500, y: 400 }, 'light');
    const statuses = getKanbanColumnsStatus(board);
    assert.equal(statuses.length, 3);
    assert.equal(statuses[0].title, 'Backlog');
    assert.equal(statuses[0].cardCount, 2);
    assert.equal(statuses[1].title, 'In Progress');
    assert.equal(statuses[1].wipLimit, 2);
    assert.equal(statuses[1].overWip, false);

    // Move first Backlog card horizontally into "In Progress" column (WIP limit = 2 -> becomes 3, over WIP!)
    const inProgressCol = board.find((e) => e.frameName === 'In Progress')!;
    const backlogCardId = statuses[0].cardIds[0];
    const draggedBoard = board.map((el) =>
      el.id === backlogCardId
        ? { ...el, x: inProgressCol.x + 40, y: inProgressCol.y + 80 }
        : el
    );

    const snapped = snapDraggedCardsToKanbanColumns(draggedBoard, new Set([backlogCardId]));
    assert.equal(snapped.snapped, true);
    assert.equal(snapped.targetColumnTitle, 'In Progress');
    assert.ok(snapped.wipExceeded);
    assert.equal(snapped.wipExceeded?.count, 3);
    assert.equal(snapped.wipExceeded?.limit, 2);

    const nextStatuses = getKanbanColumnsStatus(snapped.elements);
    assert.equal(nextStatuses[0].cardCount, 1);
    assert.equal(nextStatuses[1].cardCount, 3);
    assert.equal(nextStatuses[1].overWip, true);

    // Add a card directly and update WIP limit cleanly
    const withAdded = addCardToKanbanColumn(snapped.elements, inProgressCol.id, 'Ship telemetry QA', 'light', 'Priya');
    const raisedLimit = setKanbanColumnWipLimit(withAdded, inProgressCol.id, 5);
    const updatedStatuses = getKanbanColumnsStatus(raisedLimit);
    assert.equal(updatedStatuses[1].cardCount, 4);
    assert.equal(updatedStatuses[1].overWip, false);
  });

  it('supports interactive Timeline / Roadmap bars: status cycle, shift, add milestone, scale toggle, and hit-testing', () => {
    const timeline = createInteractiveTimelineElement({ x: 400, y: 300 }, 'light');
    assert.equal(timeline.shapeVariant, 'timeline-roadmap');
    assert.equal(timeline.timelineData?.bars.length, 3);

    const cycled = cycleTimelineBarStatus([timeline], timeline.id, 'tb_3');
    assert.equal(cycled[0].timelineData?.bars[2].status, 'In Progress');

    const shifted = shiftTimelineBar(cycled, timeline.id, 'tb_1', 1, 0);
    assert.equal(shifted[0].timelineData?.bars[0].startCol, 1);

    const added = addTimelineBar(shifted, timeline.id, 'GA Release', 'Maya', 2, 2);
    assert.equal(added[0].timelineData?.bars.length, 4);

    const scaled = toggleTimelineScale(added, timeline.id);
    assert.equal(scaled[0].timelineData?.scale, 'Weeks');
    assert.deepEqual(scaled[0].timelineData?.periods, ['Week 1', 'Week 2', 'Week 3', 'Week 4']);

    // Hit-test scale button in header top-right
    const scaleHit = hitTestTimelineWidget(scaled[0], {
      x: scaled[0].x + scaled[0].width - 140,
      y: scaled[0].y + 24,
    });
    assert.deepEqual(scaleHit, { kind: 'toggle-scale' });
  });

  it('computes Planning Poker consensus & applies Fibonacci points and RICE scores cleanly', () => {
    assert.ok(PLANNING_POKER_DECK.includes('5'));
    const summary = computePokerSummary({ Maya: '5', Alex: '8', Priya: '5' });
    assert.equal(summary.average, 6);
    assert.equal(summary.median, 5);
    assert.equal(summary.nearestFibonacci, '5');
    assert.equal(summary.spreadStatus, 'Narrow Spread');

    const divergent = computePokerSummary({ Maya: '1', Alex: '21' });
    assert.equal(divergent.spreadStatus, 'Wide Divergence');

    const sticky = createSmartStickyElement({ x: 100, y: 100 }, 'light', { text: 'Async timer sync' });
    const estimated = applyPokerEstimateToElements([sticky], [sticky.id], '8');
    assert.equal(estimated[0].estimationPoints, '8');

    const score = computeRiceScore({ reach: 800, impact: 2, confidencePct: 80, effort: 4 });
    assert.equal(score, 320);
    const withRice = applyRiceScoreToElement(estimated, [sticky.id], score);
    assert.equal(withRice[0].riceScore, 320);

    const riceTable = createRicePrioritizationTable(
      { x: 400, y: 300 },
      [
        { initiative: 'Small tweak', reach: 100, impact: 1, confidencePct: 80, effort: 2 },
        { initiative: 'Big bet', reach: 1000, impact: 3, confidencePct: 90, effort: 3 },
      ],
      'dark'
    );
    assert.equal(riceTable.type, 'table');
    assert.equal(riceTable.tableData?.rows[1][0], 'Big bet');
    assert.equal(riceTable.tableData?.rows[1][5], '900');
    assert.equal(riceTable.tableData?.showSummary, true);
  });

  it('parses spreadsheet TSV clipboard data, filters multi-column, computes summaries, and resizes columns', () => {
    const tsv = 'Task\tOwner\tHours\tStatus\nAudit\tMaya\t4\tDone\nCharts\tAlex\t8\tIn Progress\nDocs\tMaya\t2\tDone';
    const parsed = parseSpreadsheetClipboardToTableData(tsv);
    assert.ok(parsed);
    assert.equal(parsed?.rows.length, 4);
    assert.equal(parsed?.rows[0].length, 4);

    // Filter by column 1 ("Maya") AND global query ("Docs")
    const filtered = getVisibleTableRowIndices({
      ...parsed!,
      filterColumn: 1,
      filterValue: 'Maya',
      filterText: 'Docs',
    });
    assert.deepEqual(filtered, [0, 3]);

    const summaries = computeTableColumnSummaries(parsed!, [0, 1, 3]);
    assert.equal(summaries[0].label, 'Σ 2 rows');
    assert.equal(summaries[2].label, 'Σ 6 · ø 3');

    const resized = resizeTableColumnWidths(parsed!, 0, 40, 480);
    assert.equal(resized.colWidths?.length, 4);
    assert.equal(resized.colWidths![0], 160);
    assert.equal(resized.colWidths![1], 80);

    const tableEl = createWorkshopTableElement({ x: 300, y: 200 }, parsed!.rows, 'light');
    const colW = tableEl.width / 4;
    const hitDiv = hitTestTableColumnDivider(tableEl, {
      x: tableEl.x + colW + 2,
      y: tableEl.y + 40,
    });
    assert.equal(hitDiv, 0);
  });

  it('parses H1/H2/H3 headings, toggles heading prefixes, and resolves @mention autocomplete cleanly', () => {
    const blocks = parseRichTextBlocks('# Sprint Goal\n## Subhead @Maya\n- Action item');
    assert.equal(blocks[0].kind, 'h1');
    assert.equal(blocks[0].plainBody, 'Sprint Goal');
    assert.equal(blocks[1].kind, 'h2');
    assert.equal(blocks[1].runs.some((r) => r.mention && r.text === '@Maya'), true);
    assert.equal(blocks[2].kind, 'bullet');

    const toggled = toggleHeadingPrefixInText('Sprint Goal\nDetail line', 0, 5, 1);
    assert.equal(toggled.nextText, '# Sprint Goal\nDetail line');
    const upgraded = toggleHeadingPrefixInText(toggled.nextText, 2, 2, 2);
    assert.equal(upgraded.nextText, '## Sprint Goal\nDetail line');

    const activeQ = detectActiveMentionQuery('Assign to @ma', 13);
    assert.deepEqual(activeQ, { query: 'ma', atIndex: 10 });
    const inserted = applyMentionSuggestion('Assign to @ma', activeQ!.atIndex, 13, 'Maya Chen');
    assert.equal(inserted.nextText, 'Assign to @Maya.Chen ');
    assert.equal(detectActiveMentionQuery('email test@example.com', 22), null);
  });
});
