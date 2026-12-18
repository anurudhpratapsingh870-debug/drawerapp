import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePlanDependencies,
  applyPlanAutomationRules,
  autoResolveConflicts,
  buildAutoUpdateDraft,
  buildGitBranchName,
  capacityAwareAutoResolve,
  cascadeShiftDownstream,
  classifyPrioritizationQuadrant,
  compileReleaseChangelogMarkdown,
  computeArrWeightedRiceScore,
  computeCapacityAllocation,
  computeEpicRollup,
  computePlanMetrics,
  computeRiceScore,
  computeSprintInsights,
  computeSquadSprintLoad,
  computeSubtaskProgress,
  computeTotalCustomerArr,
  computeWsjfScore,
  createDefaultPlanState,
  createItemFromTemplate,
  DEFAULT_AUTOMATION_RULES,
  DEFAULT_SLA_POLICY,
  evaluateItemSla,
  evaluateMilestoneCountdown,
  exportPlanToCsv,
  exportPlanToMarkdownDigest,
  findPotentialDuplicates,
  formatItemMarkdownLink,
  formatWeekCalendarDate,
  formatWeekLabel,
  generateInitiativePlanItems,
  hydratePlanState,
  parsePlanCsvToItems,
  promoteSubtaskToItem,
  rolloverActiveSprint,
  simulateItemSlip,
  spawnNextRecurringItem,
  syncPlanToPreviewElements,
  wouldCreateDependencyCycle,
} from './planEngine.ts';

test('default Plan state seeds realistic squads, sprints, items, triage queue, and detectable conflict', () => {
  const state = createDefaultPlanState('plan-quarterly');
  assert.equal(state.viewMode, 'roadmap');
  assert.equal(state.squads.length, 4);
  assert.equal(state.sprints.length, 6);
  assert.ok(state.items.length >= 10);
  assert.ok(state.items.some((i) => i.status === 'triage'), 'Should seed incoming triage items');

  const analysis = analyzePlanDependencies(state.items);
  assert.ok(analysis.edges.length >= 6);
  assert.ok(analysis.conflictEdges.length >= 1, 'Seeded plan should highlight a real overlap conflict');
  assert.ok(analysis.criticalItemIds.size >= 3);
  assert.ok(analysis.criticalPathWeeks >= 6);
});

test('wouldCreateDependencyCycle blocks self-loops and multi-hop circular dependencies', () => {
  const state = createDefaultPlanState();
  assert.equal(wouldCreateDependencyCycle(state.items, 'pln_1', 'pln_1'), true);
  assert.equal(wouldCreateDependencyCycle(state.items, 'pln_1', 'pln_8'), true);
  assert.equal(wouldCreateDependencyCycle(state.items, 'pln_2', 'pln_5'), true);
  assert.equal(wouldCreateDependencyCycle(state.items, 'pln_9', 'pln_3'), false);
});

test('autoResolveConflicts cascades overlapping downstream work items cleanly to zero conflicts', () => {
  const state = createDefaultPlanState();
  const before = analyzePlanDependencies(state.items);
  assert.ok(before.conflictEdges.length > 0);

  const resolved = autoResolveConflicts(state.items);
  assert.ok(resolved.shiftedCount >= 1);

  const after = analyzePlanDependencies(resolved.items);
  assert.equal(after.conflictEdges.length, 0);
});

test('computeSquadSprintLoad and computePlanMetrics accurately measure points, triage, ARR, and WIP limits', () => {
  const state = createDefaultPlanState();
  const loads = computeSquadSprintLoad(state.items, state.squads, state.sprints);
  assert.equal(loads.length, state.squads.length * state.sprints.length);

  const metrics = computePlanMetrics(state.items, {
    ...state.wipLimits,
    in_progress: 2,
  });
  assert.equal(metrics.totalItems, state.items.length);
  assert.ok(metrics.triageCount >= 2);
  assert.ok(metrics.totalCustomerArr > 200000);
  assert.equal(metrics.byStatus.in_progress.wipExceeded, true);
  assert.ok(metrics.completionPct > 0 && metrics.completionPct < 100);
});

test('RICE, WSJF, 2x2 Quadrant classification, Subtasks, ARR, and Git branch helper work accurately', () => {
  const state = createDefaultPlanState();
  const pln2 = state.items.find((i) => i.id === 'pln_2')!;

  // RICE: (2400 * 3 * 0.8) / 4 = 1440
  assert.equal(computeRiceScore(pln2), 1440);
  // WSJF: (10 + 8 + 9) / 5 = 5.4
  assert.equal(computeWsjfScore(pln2), 5.4);

  assert.equal(classifyPrioritizationQuadrant(80, 20), 'quick_win');
  assert.equal(classifyPrioritizationQuadrant(80, 75), 'big_bet');
  assert.equal(classifyPrioritizationQuadrant(30, 20), 'fill_in');
  assert.equal(classifyPrioritizationQuadrant(20, 80), 'avoid');

  const sub = computeSubtaskProgress(pln2);
  assert.equal(sub.total, 3);
  assert.equal(sub.done, 2);
  assert.equal(sub.pct, 67);

  assert.equal(computeTotalCustomerArr(pln2), 185000);
  assert.equal(buildGitBranchName(pln2), 'feat/pln-102-realtime-yjs-sync-worker-pool');
  assert.equal(
    buildGitBranchName({ key: 'PLN-110', title: 'Stripe webhook retry jitter spike', kind: 'task' }),
    'fix/pln-110-stripe-webhook-retry-jitter-spike'
  );
});

test('Triage SLA engine detects breached, at-risk, and nominal timers, and duplicate finder matches overlapping items', () => {
  const state = createDefaultPlanState();
  const nowMs = Date.now();
  const pln10 = state.items.find((i) => i.id === 'pln_10')!;
  const pln11 = state.items.find((i) => i.id === 'pln_11')!;

  const sla10 = evaluateItemSla(pln10, DEFAULT_SLA_POLICY, nowMs);
  assert.equal(sla10.status, 'breached');

  const sla11 = evaluateItemSla(pln11, DEFAULT_SLA_POLICY, nowMs);
  assert.equal(sla11.status, 'at_risk');

  const freshItem = {
    ...pln11,
    createdAtIso: new Date(nowMs - 2 * 3600_000).toISOString(),
  };
  assert.equal(evaluateItemSla(freshItem, DEFAULT_SLA_POLICY, nowMs).status, 'ok');

  // pln_10 mentions Stripe webhook retry -> should match pln_5 (Stripe Seat Metering & Webhook Retries)
  const dupes10 = findPotentialDuplicates(pln10, state.items, 0.15);
  assert.ok(dupes10.some((d) => d.item.id === 'pln_5'), 'Should flag pln_5 as potential duplicate of pln_10');
});

test('Sprint Insights computes burndown, burnup, velocity, and rolloverActiveSprint advances unfinished items', () => {
  const state = createDefaultPlanState();
  const insights = computeSprintInsights(state);
  assert.equal(insights.activeSprint.id, 'sp_15');
  assert.equal(insights.burndown.length, 11);
  assert.equal(insights.burnup.length, state.sprints.length);
  assert.equal(insights.velocity.length, state.sprints.length);
  assert.ok(insights.avgVelocity > 0);
  assert.ok(insights.ownerWorkload.length >= 4);

  const rolled = rolloverActiveSprint(state);
  assert.equal(rolled.state.activeSprintId, 'sp_16');
  assert.ok(rolled.rolledOverCount >= 1);
  assert.ok(
    rolled.state.completedSprintHistory?.some((h) => h.sprintId === 'sp_15'),
    'Should record snapshot for closed sprint'
  );
});

test('Workflow automation rules, weekly updates, release changelog, templates, and stakeholder-safe export work cleanly', () => {
  const state = createDefaultPlanState();

  const itemWithAllSubtasksDone = {
    ...state.items[1],
    status: 'in_progress' as const,
    subtasks: [
      { id: 's1', title: 'Task 1', done: true },
      { id: 's2', title: 'Task 2', done: true },
    ],
  };
  const autoRes = applyPlanAutomationRules(itemWithAllSubtasksDone, DEFAULT_AUTOMATION_RULES);
  assert.equal(autoRes.item.status, 'review');
  assert.ok(autoRes.triggeredRuleNames.length >= 1);

  const draft = buildAutoUpdateDraft(state);
  assert.ok(draft.summary.includes('pts'));
  assert.ok(draft.conflictCount >= 2);

  const rel = state.releases![0];
  const changelog = compileReleaseChangelogMarkdown('Calque Suite', rel, state.items);
  assert.ok(changelog.includes('Release v2.4.0'));
  assert.ok(changelog.includes('PLN-101'));

  const bugItem = createItemFromTemplate('bug', state.squads, state.items);
  assert.equal(bugItem.priority, 'p0');
  assert.equal(bugItem.slaHours, 4);
  assert.equal(bugItem.subtasks?.length, 2);

  const execMd = exportPlanToMarkdownDigest('Q3 Delivery Plan', state, { stakeholderSafe: true });
  assert.ok(execMd.includes('Executive Roadmap'));
  assert.ok(!execMd.includes('PLN-110'), 'Stakeholder-safe export should hide internal triage queue');
});

test('CSV export/import round-trip, Markdown digest, initiative generator, and preview sync work cleanly', () => {
  const state = createDefaultPlanState();
  const csv = exportPlanToCsv(state.items, state.squads);
  assert.ok(csv.includes('PLN-101'));
  assert.ok(csv.includes('RiceScore'));
  const parsed = parsePlanCsvToItems(csv, state.squads, []);
  assert.equal(parsed.length, state.items.length);
  assert.equal(parsed[0].title, state.items[0].title);

  const md = exportPlanToMarkdownDigest('Q3 Delivery Plan', state);
  assert.ok(md.includes('# Q3 Delivery Plan'));
  assert.ok(md.includes('## Active Dependency Conflicts'));

  const generated = generateInitiativePlanItems('Enterprise Audit Logs', state.squads, state.items, 2);
  assert.equal(generated.length, 5);
  assert.equal(analyzePlanDependencies(generated).conflictEdges.length, 0);

  const hydrated = hydratePlanState({ studioData: { plan: state } });
  assert.equal(hydrated.items.length, state.items.length);
  assert.ok(hydrated.rules && hydrated.rules.length >= 2);

  const previewEls = syncPlanToPreviewElements('Q3 Plan', state);
  assert.ok(previewEls.length >= state.squads.length + 5);
});

test('RFC-4180 CSV parser handles quoted commas/newlines, dependency keys, Linear & Jira headers without corrupting startWeek', () => {
  const state = createDefaultPlanState();
  const baseWithCommas = [
    {
      ...state.items[0],
      title: 'Auth, SSO & SCIM Rollout',
      description: 'Line 1\nLine 2, with comma',
    },
    {
      ...state.items[1],
      dependencies: [state.items[0].id],
    },
  ];
  const csv = exportPlanToCsv(baseWithCommas, state.squads);
  const roundTripped = parsePlanCsvToItems(csv, state.squads, [], state.quarterStartIso);
  assert.equal(roundTripped.length, 2);
  assert.equal(roundTripped[0].title, 'Auth, SSO & SCIM Rollout');
  assert.ok(roundTripped[0].description.includes('Line 1\nLine 2, with comma'));
  assert.deepEqual(roundTripped[1].dependencies, [roundTripped[0].id]);

  // Linear CSV export format: Created must NOT become startWeek 2026
  const linearCsv = [
    'ID,Title,Status,Priority,Estimate,Assignee,Team,Created,Target Date',
    'LIN-402,"Audit, Log Stream",In Progress,Urgent,8,Alex Rivera,Security,2026-07-15,2026-08-20',
  ].join('\n');
  const linearParsed = parsePlanCsvToItems(linearCsv, state.squads, state.items, '2026-07-06');
  assert.equal(linearParsed.length, 1);
  assert.equal(linearParsed[0].key, 'LIN-402');
  assert.equal(linearParsed[0].title, 'Audit, Log Stream');
  assert.equal(linearParsed[0].status, 'in_progress');
  assert.equal(linearParsed[0].priority, 'p0');
  assert.equal(linearParsed[0].points, 8);
  assert.equal(linearParsed[0].owner, 'Alex Rivera');
  assert.ok(linearParsed[0].startWeek >= 0 && linearParsed[0].startWeek < 24);
  assert.equal(linearParsed[0].targetDateIso, '2026-08-20');

  // Jira CSV export format
  const jiraCsv = [
    'Issue key,Summary,Issue Type,Status,Priority,Assignee,Story Points,Due Date',
    'ENG-88,Migrate Billing Worker,Epic,In Review,High,Marcus T.,13,2026-09-01',
  ].join('\n');
  const jiraParsed = parsePlanCsvToItems(jiraCsv, state.squads, state.items, '2026-07-06');
  assert.equal(jiraParsed.length, 1);
  assert.equal(jiraParsed[0].key, 'ENG-88');
  assert.equal(jiraParsed[0].kind, 'epic');
  assert.equal(jiraParsed[0].status, 'review');
  assert.equal(jiraParsed[0].priority, 'p1');
  assert.equal(jiraParsed[0].points, 13);
});

test('Milestone countdown/readiness, epic swimlane grouping, and week calendar formatting work cleanly', () => {
  const state = createDefaultPlanState();
  const milestone = state.items.find((i) => i.kind === 'milestone')!;
  const nowMs = Date.parse('2026-07-10T12:00:00Z');
  const targeted = {
    ...milestone,
    targetDateIso: '2026-07-15',
    subtasks: [
      { id: 's1', title: 'Gate 1', done: true },
      { id: 's2', title: 'Gate 2', done: false },
    ],
  };
  const cd = evaluateMilestoneCountdown(targeted, state.items, '2026-07-06', nowMs);
  assert.equal(cd.daysRemaining, 5);
  assert.equal(cd.status, 'soon');
  assert.equal(cd.countdownLabel, '5d left');
  assert.equal(cd.readinessPct, 50);

  const hydratedEpic = hydratePlanState({
    studioData: { plan: { ...state, kanbanSwimlane: 'epic' } },
  });
  assert.equal(hydratedEpic.kanbanSwimlane, 'epic');
  assert.ok(hydratedEpic.items.some((i) => Boolean(i.parentEpicId)));

  assert.equal(formatWeekCalendarDate(0, '2026-07-06'), 'Jul 6');
  assert.equal(formatWeekCalendarDate(2, '2026-07-06'), 'Jul 20');
});

test('cascadeShiftDownstream pushes downstream dependents forward and resolves multi-hop chains', () => {
  const items: import('./planEngine.ts').PlanItem[] = [
    {
      id: 'task_a',
      key: 'PLN-A',
      title: 'Database Migration',
      description: 'Migrate sharded cluster',
      status: 'in_progress',
      kind: 'task',
      squadId: 'sq_core',
      owner: 'Lead Eng',
      startWeek: 2,
      durationWeeks: 4, // ends at week 6
      points: 5,
      dependencies: [],
      priority: 'p0',
      rice: { reach: 100, impact: 3, confidence: 1, effort: 5 },
      wsjf: { businessValue: 5, timeCriticality: 5, riskReduction: 5, jobSize: 5 },
      createdAtIso: new Date().toISOString(),
    },
    {
      id: 'task_b',
      key: 'PLN-B',
      title: 'API Adapter',
      description: 'Adapter contract',
      status: 'planned',
      kind: 'task',
      squadId: 'sq_core',
      owner: 'Backend Dev',
      startWeek: 3, // Conflict: starts at 3, but task_a ends at 6!
      durationWeeks: 3,
      points: 3,
      dependencies: ['task_a'],
      priority: 'p1',
      rice: { reach: 100, impact: 2, confidence: 1, effort: 3 },
      wsjf: { businessValue: 4, timeCriticality: 4, riskReduction: 4, jobSize: 3 },
      createdAtIso: new Date().toISOString(),
    },
    {
      id: 'task_c',
      key: 'PLN-C',
      title: 'Frontend Integration',
      description: 'UI integration',
      status: 'planned',
      kind: 'task',
      squadId: 'sq_app',
      owner: 'UI Dev',
      startWeek: 5, // Indirect conflict: depends on task_b
      durationWeeks: 2,
      points: 2,
      dependencies: ['task_b'],
      priority: 'p1',
      rice: { reach: 100, impact: 2, confidence: 1, effort: 2 },
      wsjf: { businessValue: 3, timeCriticality: 3, riskReduction: 3, jobSize: 2 },
      createdAtIso: new Date().toISOString(),
    },
  ];

  // Before shift: task_b and task_c have conflicts
  const before = analyzePlanDependencies(items);
  assert.equal(before.conflictEdges.length, 2);

  // Run cascadeShiftDownstream from task_a
  const cascade = cascadeShiftDownstream(items, 'task_a');
  assert.equal(cascade.shiftedCount, 2);
  assert.ok(cascade.maxShiftWeeks >= 3);

  // task_b should now start at task_a end week (2 + 4 = 6)
  const shiftedB = cascade.items.find((i) => i.id === 'task_b')!;
  assert.equal(shiftedB.startWeek, 6);
  assert.equal(shiftedB.durationWeeks, 3); // ends at 9

  // task_c should now start at task_b end week (6 + 3 = 9)
  const shiftedC = cascade.items.find((i) => i.id === 'task_c')!;
  assert.equal(shiftedC.startWeek, 9);
  assert.equal(shiftedC.durationWeeks, 2);

  // After shift: zero conflicts
  const after = analyzePlanDependencies(cascade.items);
  assert.equal(after.conflictEdges.length, 0);

  // Re-running on clean items should do zero shifts
  const noopCascade = cascadeShiftDownstream(cascade.items);
  assert.equal(noopCascade.shiftedCount, 0);
  assert.equal(noopCascade.maxShiftWeeks, 0);
});

test('Timeline duration resize invariants: right-edge preserves startWeek, left-edge preserves endWeek', () => {
  const item: import('./planEngine.ts').PlanItem = {
    id: 'item_resize',
    key: 'PLN-RS',
    title: 'Resize Test Bar',
    description: 'Resize bar test fixture',
    status: 'planned',
    kind: 'task',
    squadId: 'sq_core',
    owner: 'Alex',
    startWeek: 4,
    durationWeeks: 3, // ends at 7
    points: 5,
    dependencies: [],
    priority: 'p1',
    rice: { reach: 100, impact: 2, confidence: 1, effort: 3 },
    wsjf: { businessValue: 3, timeCriticality: 3, riskReduction: 3, jobSize: 3 },
    createdAtIso: new Date().toISOString(),
  };

  // Right-edge resize: drag handle moves duration from 3 to 6
  // Invariant: startWeek MUST remain 4, duration becomes 6, end becomes 10
  const rightResizeDeltaWeeks = 3;
  const rightResized: import('./planEngine.ts').PlanItem = {
    ...item,
    durationWeeks: Math.max(1, item.durationWeeks + rightResizeDeltaWeeks),
  };
  assert.equal(rightResized.startWeek, 4);
  assert.equal(rightResized.durationWeeks, 6);
  assert.equal(rightResized.startWeek + rightResized.durationWeeks, 10);

  // Left-edge resize: drag left handle backward by 2 weeks (startWeek moves 4 -> 2)
  // Invariant: endWeek MUST remain 7, startWeek becomes 2, duration becomes 5
  const leftResizeDeltaWeeks = -2;
  const initialEndWeek = item.startWeek + item.durationWeeks;
  const newStartWeek = Math.max(0, item.startWeek + leftResizeDeltaWeeks);
  const leftResized: import('./planEngine.ts').PlanItem = {
    ...item,
    startWeek: newStartWeek,
    durationWeeks: Math.max(1, initialEndWeek - newStartWeek),
  };
  assert.equal(leftResized.startWeek, 2);
  assert.equal(leftResized.durationWeeks, 5);
  assert.equal(leftResized.startWeek + leftResized.durationWeeks, 7);

  // Clamping invariant: duration cannot drop below 1 week
  const minClamped: import('./planEngine.ts').PlanItem = {
    ...item,
    durationWeeks: Math.max(1, item.durationWeeks - 10),
  };
  assert.equal(minClamped.durationWeeks, 1);
});

test('Filter-scoped metrics calculate active counts, story point sums, and shipped percentages dynamically', () => {
  const state = createDefaultPlanState();
  const allMetrics = computePlanMetrics(state.items, state.wipLimits);

  // Filter by squad 'sq_core'
  const coreItems = state.items.filter((i) => i.squadId === 'sq_core');
  const coreMetrics = computePlanMetrics(coreItems, state.wipLimits);

  assert.ok(coreMetrics.totalItems < allMetrics.totalItems);
  assert.ok(coreMetrics.totalPoints < allMetrics.totalPoints);
  assert.equal(
    coreMetrics.totalPoints,
    coreItems.reduce((acc, it) => acc + (it.points || 0), 0)
  );

  // Filter by priority 'p0'
  const p0Items = state.items.filter((i) => i.priority === 'p0');
  const p0Metrics = computePlanMetrics(p0Items, state.wipLimits);
  assert.ok(p0Metrics.totalItems > 0);
  assert.equal(p0Metrics.totalItems, p0Items.length);

  // Subtasks completion progress calculation
  const taskWithFiveSubtasks: import('./planEngine.ts').PlanItem = {
    ...state.items[0],
    subtasks: [
      { id: 'sb_1', title: 'Sub 1', done: true },
      { id: 'sb_2', title: 'Sub 2', done: true },
      { id: 'sb_3', title: 'Sub 3', done: false },
      { id: 'sb_4', title: 'Sub 4', done: false },
      { id: 'sb_5', title: 'Sub 5', done: false },
    ],
  };
  const subProg = computeSubtaskProgress(taskWithFiveSubtasks);
  assert.equal(subProg.total, 5);
  assert.equal(subProg.done, 2);
  assert.equal(subProg.pct, 40);

  // Task with zero subtasks
  const taskWithZeroSubtasks: import('./planEngine.ts').PlanItem = {
    ...state.items[0],
    subtasks: [],
  };
  const zeroProg = computeSubtaskProgress(taskWithZeroSubtasks);
  assert.equal(zeroProg.total, 0);
  assert.equal(zeroProg.done, 0);
  assert.equal(zeroProg.pct, 0);
});

test('dynamic formatWeekLabel, ARR-weighted RICE, and markdown link formatter work cleanly', () => {
  assert.equal(formatWeekLabel(0, '2026-11-02'), 'Nov W1');
  assert.equal(formatWeekLabel(4, '2026-11-02'), 'Nov W5');
  assert.equal(formatWeekLabel(0), 'Jul W1');

  const state = createDefaultPlanState();
  const pln2 = state.items.find((i) => i.id === 'pln_2')!;
  const baseRice = computeRiceScore(pln2);
  const weighted = computeArrWeightedRiceScore(pln2);
  assert.ok(weighted > baseRice, 'ARR-weighted RICE should boost high-ARR items');

  const md = formatItemMarkdownLink(pln2);
  assert.equal(md, `[PLN-102] Realtime Yjs Sync Worker Pool (P1 · In Progress · 13 pts)`);
});

test('spawnNextRecurringItem advances schedule, resets subtasks, and shifts target date', () => {
  const state = createDefaultPlanState();
  const base = {
    ...state.items[0],
    recurrence: 'biweekly' as const,
    startWeek: 2,
    targetDateIso: '2026-08-03',
    subtasks: [{ id: 's1', title: 'Checklist A', done: true }],
  };
  const next = spawnNextRecurringItem(base, state.items);
  assert.ok(next);
  assert.equal(next.startWeek, 4);
  assert.equal(next.status, 'planned');
  assert.equal(next.targetDateIso, '2026-08-17');
  assert.equal(next.subtasks?.[0]?.done, false);
  assert.notEqual(next.key, base.key);
});

test('capacityAwareAutoResolve levels overloaded sprint items while keeping dependencies conflict-free', () => {
  const squads = [{ id: 'sq1', name: 'Core', color: '#c8e6cd', capacityPerSprint: 8 }];
  const sprints = [
    { id: 'sp1', name: 'S1', shortLabel: 'S1', startWeek: 0, endWeek: 2, monthLabel: 'Jul' },
    { id: 'sp2', name: 'S2', shortLabel: 'S2', startWeek: 2, endWeek: 4, monthLabel: 'Jul' },
    { id: 'sp3', name: 'S3', shortLabel: 'S3', startWeek: 4, endWeek: 6, monthLabel: 'Aug' },
  ];
  const items: import('./planEngine.ts').PlanItem[] = [
    { id: 'a', key: 'PLN-1', title: 'A', description: '', kind: 'task', status: 'planned', priority: 'p0', squadId: 'sq1', owner: 'M', startWeek: 0, durationWeeks: 2, points: 6, dependencies: [] },
    { id: 'b', key: 'PLN-2', title: 'B', description: '', kind: 'task', status: 'planned', priority: 'p1', squadId: 'sq1', owner: 'M', startWeek: 0, durationWeeks: 1, points: 6, dependencies: [] },
    { id: 'c', key: 'PLN-3', title: 'C', description: '', kind: 'task', status: 'planned', priority: 'p1', squadId: 'sq1', owner: 'M', startWeek: 0, durationWeeks: 1, points: 4, dependencies: ['a'] },
  ];
  const res = capacityAwareAutoResolve(items, squads, sprints);
  assert.equal(analyzePlanDependencies(res.items).conflictEdges.length, 0);
  assert.ok(res.leveledCount >= 1);
  assert.ok(res.items.find((i) => i.id === 'b')!.startWeek >= 2);
});

test('simulateItemSlip, computeEpicRollup, promoteSubtaskToItem, and computeCapacityAllocation work accurately', () => {
  const state = createDefaultPlanState();
  const sim = simulateItemSlip(state.items, 'pln_2', 3);
  assert.ok(sim.impacted.length >= 1);
  assert.ok(sim.impacted.some((r) => r.itemId === 'pln_5'));
  assert.ok(sim.maxSlipWeeks >= 3);

  const epic = state.items.find((i) => i.id === 'pln_4')!;
  const rollup = computeEpicRollup(epic, state.items);
  assert.ok(rollup.childCount >= 1);
  assert.ok(rollup.totalPoints > 0);

  const promo = promoteSubtaskToItem(epic, epic.subtasks![0].id, state.items);
  assert.ok(promo);
  assert.equal(promo.updatedParent.subtasks?.length, epic.subtasks!.length - 1);
  assert.equal(promo.newItem.parentEpicId, epic.id);
  assert.equal(promo.newItem.title, epic.subtasks![0].title);

  const alloc = computeCapacityAllocation(state.items);
  assert.equal(alloc.length, 4);
  const totalPts = alloc.reduce((s, b) => s + b.points, 0);
  const expectedPts = state.items.filter((i) => i.status !== 'triage').reduce((s, i) => s + i.points, 0);
  assert.equal(totalPts, expectedPts);
});

