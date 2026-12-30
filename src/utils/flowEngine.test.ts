import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeProcessEventLogCsv,
  applyAllFlowOptimizations,
  applyFlowAiEditPatch,
  applyFlowOptimization,
  autoFixFlowLintIssues,
  buildFlowStateFromGeminiPayload,
  buildRaciMatrix,
  compileSopMarkdown,
  computeFlowComplexityMetrics,
  computeFlowEdgeRoute,
  computeFlowVersionDiff,
  createDefaultFlowState,
  createSopRunInstance,
  deleteFlowLane,
  detectDmnIssues,
  evaluateDmnTable,
  exportComplianceAuditCsv,
  exportDmnTablesToXml,
  exportFlowToBpmnXml,
  exportFlowToStepFunctionsAsl,
  exportRaciCsv,
  exportSopToPrintHtml,
  hydrateFlowState,
  importBpmnXmlToFlowState,
  importDrawioXmlToFlowState,
  lintFlowProcess,
  moveFlowLane,
  normalizeGatewayProbabilities,
  previewFlowOptimizationImpact,
  runMonteCarloSimulation,
  simulateFlowRun,
  suggestFlowOptimizations,
  syncFlowToPreviewElements,
} from './flowEngine';

test('default Flow state seeds 4 swimlanes, BPMN nodes, and hydrates cleanly', () => {
  const state = createDefaultFlowState();
  assert.equal(state.lanes.length, 4);
  assert.equal(state.nodes.length, 7);
  assert.equal(state.edges.length, 7);
  assert.ok((state.dmnTables || []).length >= 1);

  const hydrated = hydrateFlowState({ studioData: { flow: state } });
  assert.equal(hydrated.lanes.length, 4);
  assert.equal(hydrated.nodes.length, 7);

  // Legacy board with undefined dmnTables seeds default DMN decision table linked to gateway
  const legacyHydrated = hydrateFlowState({
    studioData: {
      flow: {
        lanes: state.lanes,
        nodes: state.nodes,
        edges: state.edges,
      },
    },
  });
  assert.ok((legacyHydrated.dmnTables || []).length >= 1);
  assert.equal(legacyHydrated.dmnTables![0].linkedNodeId, 'fn_3');

  // Explicit empty dmnTables array stays empty
  const clearedHydrated = hydrateFlowState({
    studioData: {
      flow: {
        lanes: state.lanes,
        nodes: state.nodes,
        edges: state.edges,
        dmnTables: [],
      },
    },
  });
  assert.equal((clearedHydrated.dmnTables || []).length, 0);
});

test('Flow event logs preserve case paths and timings when activity is the first column', () => {
  const state = createDefaultFlowState();
  const csv = [
    'activity,case_id,timestamp,duration_min',
    'Automated KYB Check,"Order, 42",2026-12-10T09:05:00Z,7',
    'Submit Enterprise Order,Order-43,2026-12-10T09:01:00Z,6',
    'Submit Enterprise Order,"Order, 42",2026-12-10T09:00:00Z,4',
    'Manual follow-up,Order-43,2026-12-10T09:07:00Z,12',
  ].join('\r\n');
  const overlay = analyzeProcessEventLogCsv(csv, state);
  assert.equal(overlay.totalCases, 2);
  assert.equal(overlay.totalEvents, 4);
  assert.equal(overlay.conformancePct, 50);
  assert.deepEqual(overlay.unmatchedActivities, ['Manual follow-up']);
  assert.equal(overlay.nodeStats.fn_1.observedCount, 2);
  assert.equal(overlay.nodeStats.fn_1.avgObservedMinutes, 5);
  assert.equal(overlay.nodeStats.fn_2.avgObservedMinutes, 7);
});

test('Flow event logs prefer named fields over similar metadata and still accept legacy headers', () => {
  const state = createDefaultFlowState();
  const csv = [
    'Actor,Case Owner,Updated By,Admin,Duration Min,Timestamp,Case ID,Activity',
    'Ops,Team A,Editor,1,7,2026-12-10T09:05:00Z,42,Automated KYB Check',
    'Ops,Team A,Editor,1,4,2026-12-10T09:00:00Z,42,Submit Enterprise Order',
    'Ops,Team A,Editor,1,6,2026-12-10T09:03:00Z,43,Submit Enterprise Order',
  ].join('\n');
  const overlay = analyzeProcessEventLogCsv(csv, state);
  assert.equal(overlay.totalCases, 2);
  assert.equal(overlay.conformancePct, 100);
  assert.equal(overlay.nodeStats.fn_2.avgObservedMinutes, 7);

  const legacy = analyzeProcessEventLogCsv('Step,Case,Minutes\nAutomated KYB Check,42,8', state);
  assert.equal(legacy.nodeStats.fn_2.avgObservedMinutes, 8);
});

test('lintFlowProcess detects gateway probability/fallback warnings and dead-ends, and autoFix resolves them', () => {
  const state = createDefaultFlowState();
  const initialLint = lintFlowProcess(state);
  assert.equal(initialLint.errorCount, 0);
  assert.ok(initialLint.warningCount >= 2, 'Expected default gateway warnings');

  const fixed = autoFixFlowLintIssues(state);
  assert.ok(fixed.fixedCount >= 2);
  const afterLint = lintFlowProcess(fixed.state);
  assert.equal(afterLint.errorCount, 0);
  assert.equal(afterLint.warningCount, 0);
  assert.equal(afterLint.healthScore, 100);

  // Dead-end detection check
  const broken = {
    ...fixed.state,
    edges: fixed.state.edges.filter((e) => e.sourceId !== 'fn_6'),
  };
  const brokenLint = lintFlowProcess(broken);
  assert.ok(brokenLint.issues.some((i) => i.code === 'DEAD_END' && i.nodeId === 'fn_6'));
});

test('simulateFlowRun walks happy-path and escalated gateway branches accurately with bottleneck detection', () => {
  const state = createDefaultFlowState();
  const happy = simulateFlowRun(state);
  assert.equal(happy.completed, true);
  assert.ok(happy.steps.length >= 5);
  assert.equal(happy.bottleneckNodeId, 'fn_5');

  // Force Manual Compliance Escalation branch (fe_4 -> fn_4 95m)
  const escalated = simulateFlowRun(state, { fn_3: 'fe_4' });
  assert.equal(escalated.completed, true);
  assert.equal(escalated.bottleneckNodeId, 'fn_4');
  assert.ok(escalated.totalDurationMinutes > happy.totalDurationMinutes);
  assert.ok(escalated.totalCost > happy.totalCost);
});

test('runMonteCarloSimulation computes seeded P50/P90/P99 percentiles, queue wait, SLA %, and histogram deterministically', () => {
  const state = createDefaultFlowState();
  const a = runMonteCarloSimulation(state, { trials: 1000, seed: 42 });
  const b = runMonteCarloSimulation(state, { trials: 1000, seed: 42 });

  assert.equal(a.trials, 1000);
  assert.equal(a.p50Minutes, b.p50Minutes);
  assert.equal(a.p90Minutes, b.p90Minutes);
  assert.ok(a.p50Minutes > 0);
  assert.ok(a.p90Minutes >= a.p50Minutes);
  assert.ok(a.p99Minutes >= a.p90Minutes);
  assert.equal(a.histogram.length, 8);
  assert.ok(a.nodeMetrics['fn_5'].avgLatencyMinutes > 0);

  // Increasing manual review staff/automating reduces P90
  const opts = suggestFlowOptimizations(state);
  const improved = applyFlowOptimization(state, opts[0]);
  const mcImproved = runMonteCarloSimulation(improved, { trials: 1000, seed: 42 });
  assert.ok(mcImproved.p90Minutes <= a.p90Minutes);
});

test('DMN decision table evaluator & DMN 1.3 XML export work accurately across hit policies', () => {
  const state = createDefaultFlowState();
  const dmn = state.dmnTables![0];

  const autoRes = evaluateDmnTable(dmn, {
    riskScore: 15,
    countryTier: 'Tier1',
    annualContractUsd: 24000,
  });
  assert.equal(autoRes.matchedRuleIds[0], 'r_1');
  assert.equal(autoRes.outputs[0].routeDecision, 'Auto-Approved');

  const escRes = evaluateDmnTable(dmn, {
    riskScore: 82,
    countryTier: 'Tier2',
    annualContractUsd: 90000,
  });
  assert.equal(escRes.matchedRuleIds[0], 'r_3');
  assert.equal(escRes.outputs[0].routeDecision, 'Manual Escalation');

  const dmnXml = exportDmnTablesToXml('KYB Routing', state.dmnTables!);
  assert.match(dmnXml, /<decisionTable/);
  assert.match(dmnXml, /Auto-Approved/);
});

test('RACI governance matrix, compliance audit CSV, SOP runner, and version diff work cleanly', () => {
  const state = createDefaultFlowState();
  const raciRows = buildRaciMatrix(state);
  assert.equal(raciRows.length, state.nodes.length);
  assert.ok(raciRows.some((r) => r.validationIssue === 'Missing Accountable (A)'));

  const raciCsv = exportRaciCsv(state);
  assert.match(raciCsv, /"Step","BPMN Type"/);
  const compCsv = exportComplianceAuditCsv(state);
  assert.match(compCsv, /"SOX"/);

  const run = createSopRunInstance(state, 'Acme Onboarding #42', 'Maya R.');
  assert.equal(run.status, 'in-progress');
  assert.equal(run.stepLogs.length, state.nodes.length);

  const v1 = {
    id: 'snap_1',
    versionLabel: 'v1.0',
    createdAt: 'Yesterday',
    author: 'Maya',
    note: 'Baseline',
    nodes: state.nodes,
    lanes: state.lanes,
    edges: state.edges,
  };
  const updatedState = {
    ...state,
    nodes: state.nodes.map((n) => (n.id === 'fn_4' ? { ...n, durationMinutes: 40 } : n)),
  };
  const diff = computeFlowVersionDiff(v1, updatedState);
  assert.ok(diff.some((d) => d.nodeId === 'fn_4' && d.change === 'modified'));
});

test('BPMN 2.0 XML round-trip parser, Draw.io parser, Event-Log Process Miner, and AI builder work accurately', () => {
  const state = createDefaultFlowState();
  const xml = exportFlowToBpmnXml('Enterprise KYC Onboarding', state);
  assert.match(xml, /<bpmn:definitions/);
  assert.match(xml, /<bpmn:exclusiveGateway/);
  assert.match(xml, /<bpmn:sequenceFlow/);

  const imported = importBpmnXmlToFlowState(xml);
  assert.equal(imported.title, 'Enterprise KYC Onboarding');
  assert.equal(imported.state.lanes.length, state.lanes.length);
  assert.equal(imported.state.nodes.length, state.nodes.length);
  assert.equal(imported.state.edges.length, state.edges.length);

  const origManual = state.nodes.find((n) => n.id === 'fn_4')!;
  const roundManual = imported.state.nodes.find((n) => n.id === 'fn_4')!;
  assert.equal(roundManual.durationMinutes, origManual.durationMinutes);
  assert.equal(roundManual.costAmount, origManual.costAmount);
  assert.equal(roundManual.itSystem, origManual.itSystem);
  assert.equal(roundManual.regulationTag, origManual.regulationTag);
  const origEscEdge = state.edges.find((e) => e.id === 'fe_4')!;
  const roundEscEdge = imported.state.edges.find((e) => e.id === 'fe_4')!;
  assert.equal(roundEscEdge.probabilityPct, origEscEdge.probabilityPct);

  const drawio = `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="L1" value="Ops" style="swimlane;" vertex="1" parent="1"/><mxCell id="N1" value="Start Intake" style="ellipse;" vertex="1" parent="L1"><mxGeometry x="40" y="20" width="80" height="40" as="geometry"/></mxCell><mxCell id="N2" value="Approve" style="rounded=1;" vertex="1" parent="L1"><mxGeometry x="220" y="20" width="120" height="50" as="geometry"/></mxCell><mxCell id="E1" edge="1" source="N1" target="N2" parent="1"/></root></mxGraphModel>`;
  const drawRes = importDrawioXmlToFlowState(drawio);
  assert.equal(drawRes.state.nodes.length, 2);
  assert.equal(drawRes.state.edges.length, 1);

  const csv = [
    'case_id,activity,timestamp,duration_min',
    'c1,Submit Enterprise Order,2026-12-01T10:00:00Z,4',
    'c1,Automated KYB Check,2026-12-01T10:04:00Z,3',
    'c1,Provision SSO & Vault,2026-12-01T10:07:00Z,42',
  ].join('\n');
  const mining = analyzeProcessEventLogCsv(csv, state);
  assert.equal(mining.totalCases, 1);
  assert.ok(mining.nodeStats['fn_5'].observedCount === 1);
  assert.equal(mining.nodeStats['fn_5'].avgObservedMinutes, 42);

  const aiBuilt = buildFlowStateFromGeminiPayload({
    title: 'Vendor Security Review',
    lanes: [{ tempId: 'l1', name: 'Security', role: 'AppSec' }],
    nodes: [
      { tempId: 'n1', laneTempId: 'l1', type: 'start', label: 'Request', description: '', durationMinutes: 2, costAmount: 0 },
      { tempId: 'n2', laneTempId: 'l1', type: 'end', label: 'Signed Off', description: '', durationMinutes: 1, costAmount: 0 },
    ],
    edges: [{ sourceTempId: 'n1', targetTempId: 'n2', probabilityPct: 100 }],
  });
  assert.equal(aiBuilt.state.nodes.length, 2);
  assert.equal(aiBuilt.state.edges.length, 1);

  const sop = compileSopMarkdown('Enterprise KYC Onboarding', state);
  assert.match(sop, /Standard Operating Procedure/);
  const html = exportSopToPrintHtml('Enterprise KYC Onboarding', state);
  assert.match(html, /<!DOCTYPE html>/);

  const previewEls = syncFlowToPreviewElements('Enterprise KYC Onboarding', state);
  assert.ok(previewEls.length >= 10);
});

test('AI optimization suggestions work cleanly', () => {
  const state = createDefaultFlowState();
  const suggestions = suggestFlowOptimizations(state);
  assert.ok(suggestions.length >= 2);
  const optimized = applyFlowOptimization(state, suggestions[0]);
  const origNode = state.nodes.find((n) => n.id === suggestions[0].nodeId)!;
  const optNode = optimized.nodes.find((n) => n.id === suggestions[0].nodeId)!;
  assert.ok(optNode.durationMinutes < origNode.durationMinutes);
});

test('lintFlowProcess detects isolated cycles and autoFixFlowLintIssues normalizes 200% probabilities strictly to 100%', () => {
  const base = createDefaultFlowState();
  // Create a 200% gateway probability scenario (100% + 100%) and an isolated cycle with no End Event path
  const cycleState = {
    ...base,
    nodes: [
      { id: 's1', laneId: base.lanes[0].id, type: 'start' as const, label: 'Start', description: '', x: 60, durationMinutes: 0, costAmount: 0 },
      { id: 'g1', laneId: base.lanes[0].id, type: 'xor_gateway' as const, label: 'Check', description: '', x: 240, durationMinutes: 1, costAmount: 0 },
      { id: 't1', laneId: base.lanes[0].id, type: 'user_task' as const, label: 'Approve', description: '', x: 460, durationMinutes: 10, costAmount: 10 },
      { id: 't2', laneId: base.lanes[0].id, type: 'user_task' as const, label: 'Rework', description: '', x: 460, durationMinutes: 10, costAmount: 10 },
      { id: 'e1', laneId: base.lanes[0].id, type: 'end' as const, label: 'End', description: '', x: 700, durationMinutes: 0, costAmount: 0 },
    ],
    edges: [
      { id: 'e_s_g', sourceId: 's1', targetId: 'g1', probabilityPct: 100 },
      { id: 'e_g_t1', sourceId: 'g1', targetId: 't1', conditionLabel: 'Approved', probabilityPct: 100 },
      { id: 'e_g_t2', sourceId: 'g1', targetId: 't2', conditionLabel: 'Rejected', probabilityPct: 100 },
      { id: 'e_t2_g', sourceId: 't2', targetId: 'g1', conditionLabel: 'Loop', probabilityPct: 100 },
    ],
  };

  const lintBefore = lintFlowProcess(cycleState);
  assert.ok(lintBefore.issues.some((i) => i.code === 'GATEWAY_PROBABILITY_SUM'));
  assert.ok(lintBefore.issues.some((i) => i.code === 'DEAD_END' && i.nodeId === 't1'));

  // Remove t1->e1 and make t1 loop back into g1 so ALL nodes inside cycle have outs > 0 yet cannot reach e1
  const trappedCycle = {
    ...cycleState,
    edges: [
      ...cycleState.edges,
      { id: 'e_t1_g', sourceId: 't1', targetId: 'g1', probabilityPct: 100 },
    ],
  };
  const trappedLint = lintFlowProcess(trappedCycle);
  assert.ok(trappedLint.issues.some((i) => i.code === 'ISOLATED_CYCLE' && i.nodeId === 'g1'));
  assert.ok(trappedLint.issues.some((i) => i.code === 'ISOLATED_CYCLE' && i.nodeId === 't1'));

  const fixed = autoFixFlowLintIssues(trappedCycle);
  const g1Outs = fixed.state.edges.filter((e) => e.sourceId === 'g1');
  const sum = g1Outs.reduce((s, e) => s + e.probabilityPct, 0);
  assert.equal(sum, 100, 'Auto-fixed branch probabilities must sum strictly to 100%');

  // Verify strict 2-branch 100%+100% -> 50%+50% normalization when an exit to End already exists
  const twoBranch200 = {
    ...cycleState,
    edges: [
      ...cycleState.edges.filter((e) => e.id !== 'e_t2_g'),
      { id: 'e_t1_e1', sourceId: 't1', targetId: 'e1', probabilityPct: 100 },
      { id: 'e_t2_e1', sourceId: 't2', targetId: 'e1', probabilityPct: 100 },
    ],
  };
  const fixed2 = autoFixFlowLintIssues(twoBranch200);
  const twoOuts = fixed2.state.edges.filter((e) => e.sourceId === 'g1');
  assert.equal(twoOuts.length, 2);
  assert.equal(twoOuts[0].probabilityPct, 50);
  assert.equal(twoOuts[1].probabilityPct, 50);

  const lintAfter = lintFlowProcess(fixed.state);
  assert.equal(lintAfter.errorCount, 0);
  assert.equal(fixed.fixedCount, trappedLint.issues.length - lintAfter.issues.length);
});

test('computeFlowEdgeRoute avoids intervening obstacles and routes backward rework loops cleanly', () => {
  const stepA = { id: 'a', x: 290, y: 180, w: 186, h: 78 };
  const obstacle = { id: 'obs', x: 500, y: 180, w: 186, h: 78 };
  const stepB = { id: 'b', x: 710, y: 180, w: 186, h: 78 };

  const forwardRoute = computeFlowEdgeRoute(stepA, stepB, [stepA, obstacle, stepB], {
    canvasWidth: 1280,
  });
  assert.equal(forwardRoute.isBackward, false);
  // Every intermediate segment must stay clear of obstacle's interior bounding box
  for (let i = 0; i < forwardRoute.points.length - 1; i++) {
    const p1 = forwardRoute.points[i];
    const p2 = forwardRoute.points[i + 1];
    const horizThroughObstacle =
      Math.abs(p1.y - p2.y) < 1 &&
      p1.y > obstacle.y &&
      p1.y < obstacle.y + obstacle.h &&
      Math.max(p1.x, p2.x) > obstacle.x &&
      Math.min(p1.x, p2.x) < obstacle.x + obstacle.w;
    assert.equal(horizThroughObstacle, false, 'Forward elbow must detour around Obstacle');
  }

  // Backward loop from stepB back to stepA must use a corridor outside stepB/obstacle/stepA
  const loopRoute = computeFlowEdgeRoute(stepB, stepA, [stepA, obstacle, stepB], {
    canvasWidth: 1280,
  });
  assert.equal(loopRoute.isBackward, true);
  assert.ok(loopRoute.points.length >= 4);
  const corridorPt = loopRoute.points.find((p) => p.y > stepA.y + stepA.h || p.y < stepA.y);
  assert.ok(corridorPt, 'Backward loop must detour outside node vertical bounds');
});

test('AND Parallel gateway forks across branches in simulateFlowRun & runMonteCarloSimulation', () => {
  const base = createDefaultFlowState();
  const parallelState = {
    ...base,
    nodes: [
      { id: 's', laneId: base.lanes[0].id, type: 'start' as const, label: 'Start', description: '', x: 60, durationMinutes: 0, costAmount: 0 },
      { id: 'and1', laneId: base.lanes[0].id, type: 'and_gateway' as const, label: 'Fan Out', description: '', x: 240, durationMinutes: 1, costAmount: 0 },
      { id: 'b1', laneId: base.lanes[0].id, type: 'service_task' as const, label: 'Branch A', description: '', x: 460, durationMinutes: 15, costAmount: 5, automated: true },
      { id: 'b2', laneId: base.lanes[1].id, type: 'user_task' as const, label: 'Branch B', description: '', x: 460, durationMinutes: 25, costAmount: 20, automated: false },
      { id: 'end1', laneId: base.lanes[0].id, type: 'end' as const, label: 'Done', description: '', x: 700, durationMinutes: 0, costAmount: 0 },
    ],
    edges: [
      { id: 'e1', sourceId: 's', targetId: 'and1', probabilityPct: 100 },
      { id: 'e2', sourceId: 'and1', targetId: 'b1', conditionLabel: 'Fast Track', probabilityPct: 100 },
      { id: 'e3', sourceId: 'and1', targetId: 'b2', conditionLabel: 'Audit Track', probabilityPct: 100 },
      { id: 'e4', sourceId: 'b1', targetId: 'end1', probabilityPct: 100 },
      { id: 'e5', sourceId: 'b2', targetId: 'end1', probabilityPct: 100 },
    ],
  };

  const sim = simulateFlowRun(parallelState);
  assert.equal(sim.completed, true);
  assert.ok(sim.steps.some((st) => st.nodeId === 'b1'));
  assert.ok(sim.steps.some((st) => st.nodeId === 'b2'));
  assert.ok(sim.steps.some((st) => st.parallelBranch === true));
  assert.ok((sim.visitedEdgePairs || []).includes('and1->b1'));
  assert.ok((sim.visitedEdgePairs || []).includes('and1->b2'));

  const mc = runMonteCarloSimulation(parallelState, { trials: 200, seed: 7 });
  assert.ok(mc.nodeMetrics['b1'].visitFreqPct > 80);
  assert.ok(mc.nodeMetrics['b2'].visitFreqPct > 80);
});

test('BPMN 2.0 XML export/import preserves Pools, DI diagram shapes/edges, ScriptTask, Timer, Message, Boundary SLA, and End Error', () => {
  const base = createDefaultFlowState();
  const richState = {
    ...base,
    pools: [{ id: 'pool_acme', name: 'Acme Revenue Pool' }],
    nodes: [
      { id: 'n_start', laneId: base.lanes[0].id, type: 'start' as const, label: 'Start', description: '', x: 60, durationMinutes: 0, costAmount: 0 },
      { id: 'n_script', laneId: base.lanes[1].id, type: 'script_task' as const, label: 'Transform Payload', description: '', x: 240, durationMinutes: 2, costAmount: 1, automated: true },
      { id: 'n_timer', laneId: base.lanes[1].id, type: 'timer_event' as const, label: 'Wait 15m', description: '', x: 420, durationMinutes: 15, costAmount: 0 },
      { id: 'n_msg', laneId: base.lanes[2].id, type: 'intermediate_message' as const, label: 'Webhook Ack', description: '', x: 580, durationMinutes: 1, costAmount: 0 },
      { id: 'n_sla', laneId: base.lanes[2].id, type: 'boundary_sla_event' as const, label: 'SLA Escalation', description: '', x: 740, durationMinutes: 5, costAmount: 0 },
      { id: 'n_err', laneId: base.lanes[2].id, type: 'end_error' as const, label: 'Fail Order', description: '', x: 920, durationMinutes: 0, costAmount: 0 },
    ],
    edges: [
      { id: 'fe_a', sourceId: 'n_start', targetId: 'n_script', probabilityPct: 100 },
      { id: 'fe_b', sourceId: 'n_script', targetId: 'n_timer', probabilityPct: 100 },
      { id: 'fe_c', sourceId: 'n_timer', targetId: 'n_msg', probabilityPct: 100 },
      { id: 'fe_d', sourceId: 'n_msg', targetId: 'n_sla', probabilityPct: 100 },
      { id: 'fe_e', sourceId: 'n_sla', targetId: 'n_err', probabilityPct: 100 },
    ],
  };

  const xml = exportFlowToBpmnXml('Rich BPMN', richState);
  assert.match(xml, /<bpmn:collaboration/);
  assert.match(xml, /<bpmn:participant[^>]*name="Acme Revenue Pool"/);
  assert.match(xml, /<bpmn:scriptTask/);
  assert.match(xml, /<bpmn:timerEventDefinition\b/);
  assert.match(xml, /<bpmn:messageEventDefinition\b/);
  assert.match(xml, /<bpmn:errorEventDefinition\b/);
  assert.match(xml, /attachedToRef=/);
  assert.match(xml, /<bpmndi:BPMNDiagram/);
  assert.match(xml, /<bpmndi:BPMNShape/);
  assert.match(xml, /<bpmndi:BPMNEdge/);

  const imported = importBpmnXmlToFlowState(xml);
  assert.equal(imported.state.pools?.[0]?.name, 'Acme Revenue Pool');
  assert.equal(imported.state.nodes.find((n) => n.id === 'n_script')?.type, 'script_task');
  assert.equal(imported.state.nodes.find((n) => n.id === 'n_timer')?.type, 'timer_event');
  assert.equal(imported.state.nodes.find((n) => n.id === 'n_msg')?.type, 'intermediate_message');
  assert.equal(imported.state.nodes.find((n) => n.id === 'n_sla')?.type, 'boundary_sla_event');
  assert.equal(imported.state.nodes.find((n) => n.id === 'n_err')?.type, 'end_error');
});

test('computeFlowComplexityMetrics, moveFlowLane, and deleteFlowLane work accurately', () => {
  const base = createDefaultFlowState();
  const metrics = computeFlowComplexityMetrics(base);
  assert.ok(metrics.cyclomaticComplexity >= 2);
  assert.ok(metrics.handoffCount >= 3);
  assert.equal(metrics.stepCount, base.nodes.length);
  assert.equal(metrics.edgeCount, base.edges.length);

  const moved = moveFlowLane(base, base.lanes[1].id, -1);
  assert.equal(moved.lanes[0].id, base.lanes[1].id);

  const deleted = deleteFlowLane(base, base.lanes[1].id);
  assert.equal(deleted.lanes.length, base.lanes.length - 1);
  assert.ok(deleted.nodes.every((n) => n.laneId !== base.lanes[1].id));
});

import { exportFlowToSvg, isCrossPoolEdge } from './flowEngine';

test('Phase A: INFINITE_CYCLE_NO_END detects missing-End and AND/OR deadlock cycles, and autoFix repairs MISSING_START/END/ORPHAN/CYCLE/MISSING_DMN_TABLE', () => {
  const base = createDefaultFlowState();
  // 1. Cycle with NO End event anywhere -> INFINITE_CYCLE_NO_END
  const noEndCycle = {
    ...base,
    nodes: [
      { id: 's1', laneId: base.lanes[0].id, type: 'start' as const, label: 'Start', description: '', x: 60, durationMinutes: 0, costAmount: 0 },
      { id: 't1', laneId: base.lanes[0].id, type: 'user_task' as const, label: 'Review', description: '', x: 260, durationMinutes: 10, costAmount: 10 },
      { id: 't2', laneId: base.lanes[0].id, type: 'service_task' as const, label: 'Retry', description: '', x: 480, durationMinutes: 5, costAmount: 5 },
    ],
    edges: [
      { id: 'e1', sourceId: 's1', targetId: 't1', probabilityPct: 100 },
      { id: 'e2', sourceId: 't1', targetId: 't2', probabilityPct: 100 },
      { id: 'e3', sourceId: 't2', targetId: 't1', probabilityPct: 100 },
    ],
  };
  const noEndLint = lintFlowProcess(noEndCycle);
  assert.ok(noEndLint.issues.some((i) => i.code === 'MISSING_END'));
  assert.ok(noEndLint.issues.some((i) => i.code === 'INFINITE_CYCLE_NO_END'));

  // 2. AND/OR deadlock cycle even when an End node exists elsewhere -> INFINITE_CYCLE_NO_END
  const deadlockCycle = {
    ...base,
    nodes: [
      { id: 's1', laneId: base.lanes[0].id, type: 'start' as const, label: 'Start', description: '', x: 60, durationMinutes: 0, costAmount: 0 },
      { id: 'and1', laneId: base.lanes[0].id, type: 'and_gateway' as const, label: 'Parallel Fork', description: '', x: 240, durationMinutes: 1, costAmount: 0 },
      { id: 'or1', laneId: base.lanes[0].id, type: 'or_gateway' as const, label: 'Inclusive Join', description: '', x: 440, durationMinutes: 1, costAmount: 0 },
      { id: 'e1', laneId: base.lanes[0].id, type: 'end' as const, label: 'End', description: '', x: 700, durationMinutes: 0, costAmount: 0 },
    ],
    edges: [
      { id: 'fe1', sourceId: 's1', targetId: 'and1', probabilityPct: 100 },
      { id: 'fe2', sourceId: 'and1', targetId: 'or1', probabilityPct: 100 },
      { id: 'fe3', sourceId: 'or1', targetId: 'and1', probabilityPct: 100 },
    ],
  };
  const deadlockLint = lintFlowProcess(deadlockCycle);
  assert.ok(deadlockLint.issues.some((i) => i.code === 'INFINITE_CYCLE_NO_END' && i.nodeId === 'and1'));

  // 3. Auto-fix resolves MISSING_START, MISSING_END, ORPHAN_NODE, UNOWNED_NODE, MISSING_DMN_TABLE
  const brokenAll = {
    ...base,
    nodes: [
      { id: 'b1', laneId: 'missing_lane', type: 'business_rule_task' as const, label: 'Score Risk', description: '', x: 240, durationMinutes: 4, costAmount: 2 },
      { id: 'orphan1', laneId: base.lanes[1].id, type: 'user_task' as const, label: 'Orphan Review', description: '', x: 460, durationMinutes: 12, costAmount: 10 },
    ],
    edges: [],
    dmnTables: [],
  };
  const lintBroken = lintFlowProcess(brokenAll);
  assert.ok(lintBroken.issues.some((i) => i.code === 'MISSING_START'));
  assert.ok(lintBroken.issues.some((i) => i.code === 'MISSING_END'));
  assert.ok(lintBroken.issues.some((i) => i.code === 'UNOWNED_NODE'));
  assert.ok(lintBroken.issues.some((i) => i.code === 'MISSING_DMN_TABLE'));

  const repaired = autoFixFlowLintIssues(brokenAll);
  assert.ok(repaired.fixedCount >= 4);
  const lintRepaired = lintFlowProcess(repaired.state);
  assert.equal(lintRepaired.errorCount, 0);
  assert.equal(lintRepaired.warningCount, 0);
  assert.equal(lintRepaired.healthScore, 100);
});

test('Phase B: Boundary event docking, cross-pool Message Flow, SVG export, and 48x48 circular preview ellipses work cleanly', () => {
  const base = createDefaultFlowState();
  const stateWithPoolsAndBoundary = {
    ...base,
    pools: [
      { id: 'pool_1', name: 'Customer Org' },
      { id: 'pool_2', name: 'Vendor Platform' },
    ],
    lanes: base.lanes.map((l, idx) => ({
      ...l,
      poolId: idx < 2 ? 'pool_1' : 'pool_2',
    })),
    nodes: [
      ...base.nodes,
      {
        id: 'fn_sla_dock',
        laneId: base.lanes[1].id,
        type: 'boundary_sla_event' as const,
        label: '15m SLA',
        description: 'Boundary SLA timer',
        x: 540,
        durationMinutes: 15,
        costAmount: 0,
        attachedToNodeId: 'fn_4',
        attachedOffsetPct: 0.78,
        nonInterrupting: true,
      },
    ],
    edges: [
      ...base.edges,
      {
        id: 'fe_msg_1',
        sourceId: 'fn_2',
        targetId: 'fn_5',
        conditionLabel: 'Provision Payload',
        probabilityPct: 100,
        edgeKind: 'message' as const,
      },
    ],
  };

  assert.equal(
    isCrossPoolEdge(stateWithPoolsAndBoundary, stateWithPoolsAndBoundary.edges.find((e) => e.id === 'fe_msg_1')!),
    true
  );

  // Boundary docked marker with 0 outgoing edges should not trigger DEAD_END or ORPHAN_NODE
  const lintRes = lintFlowProcess(stateWithPoolsAndBoundary);
  assert.equal(lintRes.issues.some((i) => i.nodeId === 'fn_sla_dock'), false);

  // BPMN XML round-trip preserves attachedToRef, cancelActivity, and messageFlow
  const xml = exportFlowToBpmnXml('Cross Pool & Boundary', stateWithPoolsAndBoundary);
  assert.match(xml, /attachedToRef="fn_4"/);
  assert.match(xml, /cancelActivity="false"/);
  assert.match(xml, /<bpmn:messageFlow id="fe_msg_1"/);

  const imported = importBpmnXmlToFlowState(xml);
  const importedDock = imported.state.nodes.find((n) => n.id === 'fn_sla_dock');
  assert.equal(importedDock?.attachedToNodeId, 'fn_4');
  assert.equal(importedDock?.nonInterrupting, true);
  const importedMsg = imported.state.edges.find((e) => e.id === 'fe_msg_1');
  assert.equal(importedMsg?.edgeKind, 'message');

  // Vector SVG export contains valid SVG, circular events, and labels
  const svg = exportFlowToSvg('Cross Pool & Boundary', stateWithPoolsAndBoundary);
  assert.match(svg, /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /<circle /);
  assert.match(svg, /stroke-dasharray="6 4"/);
  assert.match(svg, /15m SLA/);

  // Preview elements render circular 48x48 ellipses for events
  const preview = syncFlowToPreviewElements('Cross Pool & Boundary', stateWithPoolsAndBoundary);
  const ellipses = preview.filter((el) => el.type === 'ellipse');
  assert.ok(ellipses.length >= 2);
  assert.ok(ellipses.every((el) => el.width === 48 && el.height === 48));
});

test('AI-Native Flow: applyFlowAiEditPatch adds lane, AI node, balanced gateway edge, DMN table, and updates existing nodes non-destructively', () => {
  const base = createDefaultFlowState();
  const originalCount = base.nodes.length;
  const result = applyFlowAiEditPatch(base, {
    summary: 'Add AI Triage lane and autonomous agent step',
    addLanes: [{ tempId: 'ln_ai', name: 'AI Agents', role: 'Autonomous Triage' }],
    addNodes: [
      {
        tempId: 'n_agent',
        laneTempId: 'ln_ai',
        type: 'service_task',
        label: 'AI Triage Agent',
        description: 'Score incoming KYB dossier',
        durationMinutes: 1,
        costAmount: 0.25,
        aiConfig: { mode: 'autonomous', prompt: 'Classify risk tier', confidenceThresholdPct: 88 },
      },
    ],
    updateNodes: [
      {
        id: 'fn_4',
        aiConfig: { mode: 'human_gate', prompt: 'Approve edge cases', confidenceThresholdPct: 95 },
      },
    ],
    addEdges: [
      { sourceId: 'fn_3', targetTempId: 'n_agent', conditionLabel: 'AI Fast Path', probabilityPct: 50 },
    ],
    addDmnTables: [
      {
        name: 'AI Triage Rules',
        hitPolicy: 'FIRST',
        linkedNodeTempId: 'n_agent',
        inputs: [{ name: 'Risk', type: 'number' }],
        outputs: [{ name: 'Route' }],
        rules: [
          { inputExprs: ['< 50'], outputValues: ['Auto'], annotation: 'Low risk' },
          { inputExprs: ['*'], outputValues: ['Human Gate'], annotation: 'Fallback' },
        ],
      },
    ],
  });

  assert.equal(result.delta.addedLanes, 1);
  assert.equal(result.delta.addedNodes, 1);
  assert.equal(result.delta.updatedNodes, 1);
  assert.equal(result.delta.addedDmnTables, 1);
  assert.equal(result.state.nodes.length, originalCount + 1);
  const added = result.state.nodes.find((n) => n.label === 'AI Triage Agent');
  assert.ok(added);
  assert.equal(added.aiConfig?.mode, 'autonomous');
  assert.equal(result.state.nodes.find((n) => n.id === 'fn_4')?.aiConfig?.mode, 'human_gate');
  // Untouched node stays intact
  assert.equal(result.state.nodes.find((n) => n.id === 'fn_1')?.label, base.nodes.find((n) => n.id === 'fn_1')?.label);
  // Gateway probabilities normalized to 100
  const gwOuts = result.state.edges.filter((e) => e.sourceId === 'fn_3');
  assert.equal(gwOuts.reduce((s, e) => s + e.probabilityPct, 0), 100);
});

test('AI-Native Flow: normalizeGatewayProbabilities, previewFlowOptimizationImpact, and applyAllFlowOptimizations work cleanly', () => {
  const base = createDefaultFlowState();
  const skewed = base.edges.map((e) =>
    e.sourceId === 'fn_3' ? { ...e, probabilityPct: 90 } : e
  );
  const balanced = normalizeGatewayProbabilities(skewed, 'fn_3');
  const sum = balanced.filter((e) => e.sourceId === 'fn_3').reduce((s, e) => s + e.probabilityPct, 0);
  assert.equal(sum, 100);

  const suggestions = suggestFlowOptimizations(base);
  assert.ok(suggestions.length >= 1);
  const roi = previewFlowOptimizationImpact(base, suggestions);
  assert.ok(roi.afterP90Minutes <= roi.beforeP90Minutes);
  assert.ok(roi.afterAvgCost <= roi.beforeAvgCost);
  assert.ok(roi.afterAutomatedPct >= roi.beforeAutomatedPct);

  const allApplied = applyAllFlowOptimizations(base, suggestions);
  const mcAfter = runMonteCarloSimulation(allApplied, { trials: 400, seed: 42 });
  assert.ok(mcAfter.p90Minutes <= roi.beforeP90Minutes);
});

test('AI-Native Flow: detectDmnIssues flags duplicate UNIQUE rules and missing catch-all fallback', () => {
  const issues = detectDmnIssues({
    id: 'dmn_test',
    name: 'Conflict Check',
    hitPolicy: 'UNIQUE',
    inputs: [{ id: 'tier', name: 'Tier', type: 'string' }],
    outputs: [{ id: 'act', name: 'Action' }],
    rules: [
      { id: 'r1', inputExprs: ['Gold'], outputValues: ['Approve'] },
      { id: 'r2', inputExprs: ['Gold'], outputValues: ['Review'] },
    ],
  });
  assert.ok(issues.some((i) => i.severity === 'error'));
  assert.ok(issues.some((i) => i.severity === 'warning'));
});

test('AI-Native Flow: exportFlowToStepFunctionsAsl outputs valid ASL JSON with Bedrock invoke for AI nodes', () => {
  const base = createDefaultFlowState();
  const stateWithAi = {
    ...base,
    nodes: base.nodes.map((n) =>
      n.id === 'fn_2'
        ? {
            ...n,
            aiConfig: {
              mode: 'autonomous' as const,
              prompt: 'Verify KYB records',
              confidenceThresholdPct: 90,
            },
          }
        : n
    ),
  };
  const aslText = exportFlowToStepFunctionsAsl('AI KYC Flow', stateWithAi);
  const parsed = JSON.parse(aslText);
  assert.ok(parsed.StartAt);
  assert.ok(parsed.States);
  const values = Object.values(parsed.States) as Array<{ Type?: string; Resource?: string }>;
  assert.ok(values.some((s) => s.Type === 'Choice'));
  assert.ok(values.some((s) => s.Type === 'Succeed'));
  assert.ok(values.some((s) => s.Type === 'Task' && s.Resource?.includes('bedrock:invokeModel')));
});

test('AI-Native Flow: buildFlowStateFromGeminiPayload preserves aiConfig and links generated dmnTables', () => {
  const built = buildFlowStateFromGeminiPayload({
    title: 'AI Claims Intake',
    lanes: [{ tempId: 'l1', name: 'AI Intake', role: 'Agent' }],
    nodes: [
      { tempId: 's', laneTempId: 'l1', type: 'start', label: 'Claim Filed', description: '', durationMinutes: 0, costAmount: 0 },
      {
        tempId: 'a',
        laneTempId: 'l1',
        type: 'business_rule_task',
        label: 'Score Claim',
        description: 'Run AI rules',
        durationMinutes: 1,
        costAmount: 0.1,
        slaMinutes: 5,
        aiConfig: { mode: 'autonomous', prompt: 'Score fraud risk', confidenceThresholdPct: 85 },
      },
      { tempId: 'e', laneTempId: 'l1', type: 'end', label: 'Closed', description: '', durationMinutes: 0, costAmount: 0 },
    ],
    edges: [
      { sourceTempId: 's', targetTempId: 'a', probabilityPct: 100 },
      { sourceTempId: 'a', targetTempId: 'e', probabilityPct: 100 },
    ],
    dmnTables: [
      {
        name: 'Claim Fraud Matrix',
        hitPolicy: 'FIRST',
        linkedNodeTempId: 'a',
        inputs: [{ name: 'Amount', type: 'number' }],
        outputs: [{ name: 'Decision' }],
        rules: [
          { inputExprs: ['<= 1000'], outputValues: ['Auto Pay'] },
          { inputExprs: ['*'], outputValues: ['Adjuster Review'] },
        ],
      },
    ],
  });

  const ruleNode = built.state.nodes.find((n) => n.label === 'Score Claim');
  assert.equal(ruleNode?.aiConfig?.mode, 'autonomous');
  assert.equal(ruleNode?.slaMinutes, 5);
  assert.ok(ruleNode?.dmnTableId);
  assert.equal(built.state.dmnTables?.length, 1);
  assert.equal(built.state.dmnTables?.[0].linkedNodeId, ruleNode?.id);
});
