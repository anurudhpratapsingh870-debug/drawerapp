import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeProcessEventLogCsv,
  applyFlowOptimization,
  autoFixFlowLintIssues,
  buildFlowStateFromGeminiPayload,
  buildRaciMatrix,
  compileSopMarkdown,
  computeFlowVersionDiff,
  createDefaultFlowState,
  createSopRunInstance,
  evaluateDmnTable,
  exportComplianceAuditCsv,
  exportDmnTablesToXml,
  exportFlowToBpmnXml,
  exportRaciCsv,
  exportSopToPrintHtml,
  hydrateFlowState,
  importBpmnXmlToFlowState,
  importDrawioXmlToFlowState,
  lintFlowProcess,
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
