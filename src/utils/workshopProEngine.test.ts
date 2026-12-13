import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORKSHOP_SHAPE_LIBRARY,
  createWorkshopShapeElement,
  createMindMapStarterTree,
  parseTextOutlineToMindMap,
  toggleMindMapCollapse,
  rebalanceMindMapTree,
  tokenizeCodeLine,
  createCodeBlockElement,
  parseCsvToTableData,
  exportTableDataToCsv,
  sortTableDataByColumn,
  filterTableData,
  setTableCellStyle,
  mergeTableCellRange,
  createLivePollElement,
  castPollVote,
  createProjectTrackerElement,
  cycleTrackerItemStatus,
  createWashiTapeElement,
  createFaceStampElement,
  generateWorkshopAiAssistPreview,
} from './workshopProEngine';

test('workshopProEngine: expands FigJam shape catalog across Basic, Flowchart, and Tech Cloud', () => {
  const categories = new Set(WORKSHOP_SHAPE_LIBRARY.map((s) => s.category));
  assert.ok(categories.has('Basic'));
  assert.ok(categories.has('Flowchart'));
  assert.ok(categories.has('Tech Cloud'));
  assert.ok(WORKSHOP_SHAPE_LIBRARY.length >= 25);

  const shieldSpec = WORKSHOP_SHAPE_LIBRARY.find((s) => s.shapeVariant === 'shield');
  assert.ok(shieldSpec);
  const el = createWorkshopShapeElement(shieldSpec, { x: 200, y: 200 }, 'light');
  assert.equal(el.shapeVariant, 'shield');
  assert.equal(el.text, 'Auth Gate');
});

test('workshopProEngine: Mind Map tree collapse/expand & outline parsing work cleanly', () => {
  const elements = parseTextOutlineToMindMap(
    'Platform Launch\n  Backend API\n    Auth Service\n  Workshop UI\n    Polls Widget',
    { x: 400, y: 300 },
    'light'
  );
  const root = elements.find((e) => !e.mindmapParentId && e.type === 'rectangle')!;
  assert.ok(root);
  assert.equal(root.text, 'Platform Launch');

  const backendNode = elements.find((e) => e.text === 'Backend API')!;
  assert.ok(backendNode);

  // Collapse Backend API branch -> hides Auth Service child + arrow
  const collapsed = toggleMindMapCollapse(elements, backendNode.id);
  assert.equal(collapsed.collapsed, true);
  assert.equal(collapsed.affectedCount, 1);
  const authNode = collapsed.elements.find((e) => e.text === 'Auth Service')!;
  assert.equal(authNode.isHidden, true);

  // Expand back -> visible again
  const expanded = toggleMindMapCollapse(collapsed.elements, backendNode.id);
  assert.equal(expanded.collapsed, false);
  const authExpanded = expanded.elements.find((e) => e.text === 'Auth Service')!;
  assert.equal(authExpanded.isHidden, false);

  // Rebalance starter tree without overlapping children
  const starter = createMindMapStarterTree({ x: 300, y: 300 }, 'dark');
  const rebalanced = rebalanceMindMapTree(starter, starter[0].id);
  const rects = rebalanced.filter((e) => e.type === 'rectangle' && e.mindmapParentId);
  assert.equal(rects.length, 3);
  assert.ok(rects[0].y < rects[1].y && rects[1].y < rects[2].y);
});

test('workshopProEngine: Code Block & Syntax Tokenizer detect keywords, strings, numbers, comments', () => {
  const block = createCodeBlockElement({ x: 100, y: 100 }, 'typescript');
  assert.equal(block.shapeVariant, 'code-block');
  assert.equal(block.codeLanguage, 'typescript');

  const tokens = tokenizeCodeLine('const limit = 42; // max seats');
  assert.ok(tokens.some((t) => t.kind === 'keyword' && t.text === 'const'));
  assert.ok(tokens.some((t) => t.kind === 'number' && t.text === '42'));

  const commentOnly = tokenizeCodeLine('// pure comment');
  assert.equal(commentOnly.length, 1);
  assert.equal(commentOnly[0].kind, 'comment');
});

test('workshopProEngine: Rich Table CSV import/export, numeric/alpha sort, filter, cell style & merge', () => {
  const csv = 'Feature,Owner,Priority\n"Polls, Live",Maya,2\nCode Block,Alex,1\nMindmap,Priya,3';
  const tbl = parseCsvToTableData(csv);
  assert.equal(tbl.rows.length, 4);
  assert.equal(tbl.rows[1][0], 'Polls, Live');

  const sorted = sortTableDataByColumn(tbl, 2, 'asc');
  assert.equal(sorted.rows[0][0], 'Feature'); // Header stays first
  assert.equal(sorted.rows[1][0], 'Code Block'); // Priority 1 first
  assert.equal(sorted.rows[3][0], 'Mindmap'); // Priority 3 last

  const matching = filterTableData(sorted, 'maya');
  assert.deepEqual(matching, [0, 2]); // Header + Maya row (moved to index 2 after sort)

  const styled = setTableCellStyle(sorted, 1, 0, { bold: true, bg: '#EEF2FF' });
  assert.equal(styled.cellStyles?.['1:0']?.bold, true);

  const merged = mergeTableCellRange(styled, 1, 1, 2, 2);
  assert.equal(merged.mergedCells?.length, 1);
  assert.equal(merged.mergedCells?.[0].rowSpan, 2);

  const exported = exportTableDataToCsv(tbl);
  assert.ok(exported.includes('"Polls, Live"'));
});

test('workshopProEngine: Polls, Project Tracker, Washi Tape, Face Stamp & AI Assist previews work accurately', () => {
  const poll = createLivePollElement({ x: 0, y: 0 }, 'light');
  const firstOpt = poll.pollData!.options[0];
  const secondOpt = poll.pollData!.options[1];

  const voted1 = castPollVote([poll], poll.id, secondOpt.id, 'user_a');
  assert.equal(voted1[0].pollData!.options[1].votes, secondOpt.votes + 1);

  // Changing vote in single-choice poll removes previous vote from user_a
  const voted2 = castPollVote(voted1, poll.id, firstOpt.id, 'user_a');
  assert.equal(voted2[0].pollData!.options[1].votes, secondOpt.votes);
  assert.equal(voted2[0].pollData!.options[0].votes, firstOpt.votes + 1);

  const tracker = createProjectTrackerElement({ x: 0, y: 0 }, 'light');
  const todoItem = tracker.trackerData!.items.find((i) => i.status === 'Todo')!;
  const cycled = cycleTrackerItemStatus([tracker], tracker.id, todoItem.id);
  assert.equal(cycled[0].trackerData!.items.find((i) => i.id === todoItem.id)!.status, 'In Progress');

  const tape = createWashiTapeElement({ x: 50, y: 50 }, 'light', 'dots');
  assert.equal(tape.shapeVariant, 'washi-tape');
  assert.equal(tape.washiPattern, 'dots');

  const stamp = createFaceStampElement({ x: 0, y: 0 }, 'Maya Lin');
  assert.equal(stamp.stampAvatarInitials, 'ML');

  const aiPreview = generateWorkshopAiAssistPreview({
    action: 'generate-timeline',
    elements: [],
    selectedIds: [],
    viewportCenter: { x: 200, y: 200 },
    theme: 'light',
    promptText: 'Q4 Launch',
  });
  assert.equal(aiPreview.mode, 'append-elements');
  assert.ok((aiPreview.proposedElements?.length || 0) >= 4);
});
