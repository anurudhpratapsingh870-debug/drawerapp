import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePlanDependencies,
  applyPlanAutomationRules,
  autoResolveConflicts,
  buildAutoUpdateDraft,
  buildGitBranchName,
  classifyPrioritizationQuadrant,
  compileReleaseChangelogMarkdown,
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
  formatWeekCalendarDate,
  generateInitiativePlanItems,
  hydratePlanState,
  parsePlanCsvToItems,
  rolloverActiveSprint,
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
