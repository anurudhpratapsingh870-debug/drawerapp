import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import { createSmartStickyElement } from './workspaceModeEngine';
import { createWorkshopTableElement } from './workshopProEngine';
import {
  buildBreakoutGroupCanvasElements,
  canModifyElementLock,
  convertStickiesToTableElement,
  convertTableToStickyElements,
  createEmpathyMapElements,
  createIcebreakerPromptElement,
  createStopwatchLap,
  formatClockMMSS,
  generateBalancedBreakoutGroups,
  isElementMaskedByCollapsedSection,
  pickRandomWorkshopIdea,
} from './workshopPhase1Engine';

test('convertStickiesToTableElement converts sticky notes sorted by votes into structured table', () => {
  const s1 = createSmartStickyElement({ x: 100, y: 100 }, 'light', { colorId: 'butter', text: 'Simplify onboarding', authorName: 'Maya' });
  s1.votes = 2;
  s1.voteDots = ['u1', 'u2'];
  const s2 = createSmartStickyElement({ x: 320, y: 100 }, 'light', { colorId: 'sky', text: 'Ship dark mode tables', authorName: 'Liam' });
  s2.votes = 5;
  s2.voteDots = ['u1', 'u2', 'u3', 'u4', 'u5'];

  const result = convertStickiesToTableElement([s1, s2], [s1.id, s2.id], { x: 500, y: 300 }, 'light');
  assert.ok(result);
  assert.equal(result.convertedCount, 2);
  assert.equal(result.table.type, 'table');
  assert.equal(result.table.tableData?.rows.length, 3);
  assert.deepEqual(result.table.tableData?.rows[0], ['Idea', 'Theme', 'Author', 'Votes', 'Status']);
  // Higher votes first
  assert.equal(result.table.tableData?.rows[1][0], 'Ship dark mode tables');
  assert.equal(result.table.tableData?.rows[1][2], 'Liam');
  assert.equal(result.table.tableData?.rows[1][3], '5');
});

test('convertTableToStickyElements explodes table rows into color-coded sticky notes', () => {
  const tbl = createWorkshopTableElement(
    { x: 200, y: 200 },
    [
      ['Idea', 'Theme', 'Author', 'Votes'],
      ['Improve search latency', 'Sky', 'Asha', '4'],
      ['Add CSV export', 'Mint', 'Devon', '1'],
    ],
    'light'
  );
  const stickies = convertTableToStickyElements(tbl, 'light', 'Team');
  assert.equal(stickies.length, 2);
  assert.equal(stickies[0].type, 'sticky');
  assert.ok(stickies[0].text?.includes('Improve search latency'));
  assert.equal(stickies[0].authorName, 'Asha');
  assert.equal(stickies[0].votes, 4);
  assert.equal(stickies[1].authorName, 'Devon');
});

test('pickRandomWorkshopIdea picks deterministically and respects excludeIds', () => {
  const s1 = createSmartStickyElement({ x: 0, y: 0 }, 'light', { colorId: 'butter', text: 'Idea Alpha' });
  const s2 = createSmartStickyElement({ x: 200, y: 0 }, 'light', { colorId: 'mint', text: 'Idea Beta' });

  const first = pickRandomWorkshopIdea([s1, s2], { rng: () => 0.1 });
  assert.ok(first);
  assert.equal(first.element.id, s1.id);
  assert.equal(first.poolSize, 2);

  const second = pickRandomWorkshopIdea([s1, s2], { excludeIds: [s1.id], rng: () => 0.1 });
  assert.ok(second);
  assert.equal(second.element.id, s2.id);
});

test('generateBalancedBreakoutGroups distributes participants evenly and builds section frames', () => {
  const names = ['Alice', 'Bob', 'Carlos', 'Diana', 'Elena', 'Farid', 'Grace'];
  const groups = generateBalancedBreakoutGroups(names, 3, () => 0.5);
  assert.equal(groups.length, 3);
  const sizes = groups.map((g) => g.members.length).sort();
  assert.deepEqual(sizes, [2, 2, 3]);

  const spawned = buildBreakoutGroupCanvasElements(groups, { x: 400, y: 300 }, 'light', 'Brainstorm');
  const frames = spawned.filter((e) => e.type === 'frame');
  const stickies = spawned.filter((e) => e.type === 'sticky');
  assert.equal(frames.length, 3);
  assert.equal(stickies.length, 6);
});

test('formatClockMMSS and createStopwatchLap calculate splits cleanly', () => {
  assert.equal(formatClockMMSS(0), '00:00');
  assert.equal(formatClockMMSS(125), '02:05');

  const lap1 = createStopwatchLap(42, []);
  assert.equal(lap1.lapNumber, 1);
  assert.equal(lap1.splitSeconds, 42);

  const lap2 = createStopwatchLap(100, [lap1], 'Ideation Wrap');
  assert.equal(lap2.lapNumber, 2);
  assert.equal(lap2.splitSeconds, 58);
  assert.equal(lap2.label, 'Ideation Wrap');
});

test('canModifyElementLock enforces Facilitator Super-Lock and isElementMaskedByCollapsedSection hides inner elements', () => {
  const normalLock = createExcalidrawElement({ type: 'rectangle', x: 0, y: 0, width: 100, height: 60, locked: true });
  const facLock = createExcalidrawElement({ type: 'frame', x: 0, y: 0, width: 400, height: 300, locked: true, facilitatorLocked: true, sectionCollapsed: true });
  const insideNote = createSmartStickyElement({ x: 150, y: 150 }, 'light', { colorId: 'butter', text: 'Secret' });
  const outsideNote = createSmartStickyElement({ x: 700, y: 700 }, 'light', { colorId: 'butter', text: 'Public' });

  assert.equal(canModifyElementLock(normalLock, false), true);
  assert.equal(canModifyElementLock(facLock, false), false);
  assert.equal(canModifyElementLock(facLock, true), true);

  assert.equal(isElementMaskedByCollapsedSection(insideNote, [facLock]), true);
  assert.equal(isElementMaskedByCollapsedSection(outsideNote, [facLock]), false);
  assert.equal(isElementMaskedByCollapsedSection(facLock, [facLock]), false);
});

test('createEmpathyMapElements and createIcebreakerPromptElement produce valid canvas widgets', () => {
  const empathy = createEmpathyMapElements({ x: 500, y: 400 }, 'light', 'Enterprise Buyer');
  assert.equal(empathy.length, 10); // 1 frame + 4 quadrants + 4 stickies + 1 persona hub
  assert.equal(empathy[0].type, 'frame');
  assert.ok(empathy[0].frameName?.includes('Enterprise Buyer'));

  const ice = createIcebreakerPromptElement({ x: 200, y: 200 }, 'dark', () => 0.2);
  assert.equal(ice.type, 'rectangle');
  assert.ok(ice.text?.startsWith('ICEBREAKER CHECK-IN'));
});
