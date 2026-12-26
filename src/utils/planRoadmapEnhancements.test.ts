import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultPlanState, PlanHoliday } from './planEngine';
import {
  clearPlanBaseline,
  computeBaselineSlip,
  computeGanttAvatarStack,
  computeSquadSprintHeatmap,
  computeVirtualWindow,
  extractInitials,
  getHolidayWeeksMap,
  lockPlanBaseline,
  resolveSquadIdAtY,
} from './planRoadmapEnhancements';

test('baseline lock, slip detection, early finish, shift, and clear work cleanly', () => {
  const state = createDefaultPlanState();
  const locked = lockPlanBaseline(state, '2026-12-24T10:00:00Z');
  assert.equal(locked.baselineLockedAtIso, '2026-12-24T10:00:00Z');

  const activeItem = locked.items.find((i) => i.status !== 'triage')!;
  assert.equal(activeItem.baselineStartWeek, activeItem.startWeek);
  assert.equal(activeItem.baselineDurationWeeks, activeItem.durationWeeks);
  assert.equal(computeBaselineSlip(activeItem).status, 'on_plan');

  // Slipped +2 weeks
  const slipped = { ...activeItem, startWeek: activeItem.startWeek + 2 };
  const slipEval = computeBaselineSlip(slipped);
  assert.equal(slipEval.hasBaseline, true);
  assert.equal(slipEval.status, 'slipped');
  assert.equal(slipEval.endSlipWeeks, 2);
  assert.equal(slipEval.label, '+2w slip');

  // Finished 1 week early
  const early = {
    ...activeItem,
    durationWeeks: Math.max(1, activeItem.durationWeeks - 1),
  };
  if (early.durationWeeks < activeItem.durationWeeks) {
    const earlyEval = computeBaselineSlip(early);
    assert.equal(earlyEval.status, 'early');
    assert.equal(earlyEval.label, '-1w early');
  }

  // Clear baseline
  const cleared = clearPlanBaseline(locked);
  assert.equal(cleared.baselineLockedAtIso, undefined);
  const clearedItem = cleared.items.find((i) => i.id === activeItem.id)!;
  assert.equal(clearedItem.baselineStartWeek, undefined);
  assert.equal(computeBaselineSlip(clearedItem).hasBaseline, false);
});

test('squad sprint heatmap classifies idle, healthy, high, and overloaded accurately', () => {
  const squads = [{ id: 'sq-a', name: 'Core', color: '#2563eb', capacityPerSprint: 10 }];
  const sprints = [
    { id: 'sp-1', name: 'Sprint 1', shortLabel: 'S1', startWeek: 0, endWeek: 2, monthLabel: 'Jan' },
    { id: 'sp-2', name: 'Sprint 2', shortLabel: 'S2', startWeek: 2, endWeek: 4, monthLabel: 'Jan' },
    { id: 'sp-3', name: 'Sprint 3', shortLabel: 'S3', startWeek: 4, endWeek: 6, monthLabel: 'Feb' },
    { id: 'sp-4', name: 'Sprint 4', shortLabel: 'S4', startWeek: 6, endWeek: 8, monthLabel: 'Feb' },
  ];
  const base = createDefaultPlanState().items[0];
  const items = [
    { ...base, id: '1', squadId: 'sq-a', status: 'planned' as const, startWeek: 0, durationWeeks: 2, points: 5 },  // 50% healthy
    { ...base, id: '2', squadId: 'sq-a', status: 'planned' as const, startWeek: 2, durationWeeks: 2, points: 8 },  // 80% high
    { ...base, id: '3', squadId: 'sq-a', status: 'planned' as const, startWeek: 4, durationWeeks: 2, points: 13 }, // 130% overloaded
    { ...base, id: '4', squadId: 'sq-a', status: 'triage' as const, startWeek: 6, durationWeeks: 2, points: 9 },   // excluded triage -> idle
  ];

  const heatmap = computeSquadSprintHeatmap(squads, sprints, items).get('sq-a')!;
  assert.equal(heatmap.length, 4);
  assert.equal(heatmap[0].severity, 'healthy');
  assert.equal(heatmap[0].utilizationPct, 50);
  assert.equal(heatmap[1].severity, 'high');
  assert.equal(heatmap[2].severity, 'overloaded');
  assert.equal(heatmap[3].severity, 'idle');
  assert.equal(heatmap[3].allocatedPoints, 0);
});

test('gantt avatar stack deduplicates owner and subtask owners with overflow count', () => {
  const base = createDefaultPlanState().items[0];
  const item = {
    ...base,
    owner: 'Maya Lin',
    subtasks: [
      { id: 's1', title: 'A', done: true, owner: 'maya lin' },
      { id: 's2', title: 'B', done: false, owner: 'Devon Brooks' },
      { id: 's3', title: 'C', done: false, owner: 'Priya Nair' },
      { id: 's4', title: 'D', done: false, owner: 'Sam Ortiz' },
    ],
  };

  assert.equal(extractInitials('Maya Lin'), 'ML');
  assert.equal(extractInitials('Devon'), 'DE');
  const stack = computeGanttAvatarStack(item, 3);
  assert.equal(stack.badges.length, 3);
  assert.deepEqual(
    stack.badges.map((b) => b.initials),
    ['ML', 'DB', 'PN']
  );
  assert.equal(stack.overflowCount, 1);
});

test('virtual window handles small lists un-windowed and 500+ lists smoothly', () => {
  const small = computeVirtualWindow(20, 400, 600, 48);
  assert.equal(small.startIdx, 0);
  assert.equal(small.endIdx, 20);
  assert.equal(small.topSpacerPx, 0);
  assert.equal(small.bottomSpacerPx, 0);

  const bigMid = computeVirtualWindow(500, 4800, 600, 48, 6, 60);
  assert.equal(bigMid.startIdx, 94);
  assert.ok(bigMid.endIdx > bigMid.startIdx && bigMid.endIdx <= 500);
  assert.equal(bigMid.topSpacerPx, bigMid.startIdx * 48);
  assert.equal(bigMid.bottomSpacerPx, (500 - bigMid.endIdx) * 48);
  assert.equal(
    bigMid.topSpacerPx + (bigMid.endIdx - bigMid.startIdx) * 48 + bigMid.bottomSpacerPx,
    500 * 48
  );
});

test('resolveSquadIdAtY and holiday weeks map behave deterministically', () => {
  const lanes = [
    { squad: { id: 'a' }, yTop: 0, height: 100 },
    { squad: { id: 'b' }, yTop: 100, height: 120 },
    { squad: { id: 'c' }, yTop: 220, height: 80 },
  ];
  assert.equal(resolveSquadIdAtY(lanes, -10), 'a');
  assert.equal(resolveSquadIdAtY(lanes, 50), 'a');
  assert.equal(resolveSquadIdAtY(lanes, 150), 'b');
  assert.equal(resolveSquadIdAtY(lanes, 299), 'c');
  assert.equal(resolveSquadIdAtY(lanes, 500), 'c');
  assert.equal(resolveSquadIdAtY([], 10), null);

  const holidays: PlanHoliday[] = [
    { id: 'h1', label: 'Winter Break', startWeek: 2, endWeek: 4, kind: 'holiday' },
    { id: 'h2', label: 'Code Freeze', startWeek: 3, endWeek: 5, kind: 'freeze' },
  ];
  const map = getHolidayWeeksMap(holidays, 12);
  assert.equal(map.get(1), undefined);
  assert.equal(map.get(2)?.length, 1);
  assert.equal(map.get(3)?.length, 2);
  assert.equal(map.get(4)?.[0].label, 'Code Freeze');
  assert.equal(map.get(5), undefined);
});
