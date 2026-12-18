import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addChildNode,
  addDecisionCriterion,
  addFloatingTopic,
  addRelationArc,
  addSiblingNode,
  applyAiExpandedNodes,
  applyAtlasAiEditPatch,
  buildAtlasFromExtractedDoc,
  buildAtlasRagIndex,
  buildKnowledgeGraph,
  buildPitchSequence,
  computeFishboneLayout,
  computeNodeRollupStats,
  computeRadialMindMapLayout,
  computeServiceReadinessScore,
  computeTeamCatalogRollups,
  computeTimelineLayout,
  computeTopologyCostRollup,
  computeTopologyLayout,
  computeTopDownTreeLayout,
  computeTreeMatrixRows,
  createDefaultAtlasState,
  deleteAtlasNode,
  deleteAtlasNodePromoteChildren,
  detectCircularDependencies,
  dockFloatingNode,
  evaluateDecisionMatrix,
  evaluateDecisionMatrixSensitivity,
  evaluateNodeSlaBreach,
  expandBranchWithSuggestions,
  exportAtlasToBackstageYaml,
  exportAtlasToMarkdown,
  exportAtlasToObsidianCanvas,
  exportAtlasToOpml,
  exportAtlasToSvg,
  exportDecisionRationaleMarkdown,
  exportFlashcardsToAnkiCsv,
  extractFlashcardsFromAtlas,
  extractWikiLinksFromMarkdown,
  formatStructuredSlaMetric,
  getAtlasNodeAncestryPath,
  getFocusBranchVisibleIds,
  getMatchingFilterNodeIds,
  hydrateAtlasState,
  importBackstageYamlToAtlas,
  importObsidianCanvasToAtlas,
  indentNode,
  inferNodeCloudProvider,
  ingestTelemetrySnapshot,
  insertParentNode,
  isDarkHexColor,
  isSlaMetricBreached,
  outdentNode,
  parseMarkdownOutlineToAtlas,
  reorderSiblingNode,
  sanitizeSafeHttpUrl,
  setExpandDepth,
  simulateBlastRadius,
  spawnChildInsightFromExcerpt,
  syncAtlasToPreviewElements,
  synthesizeSubtreeBrief,
  toggleCollapseNode,
  toggleSubtreeBoundary,
  traceServiceDependencies,
  updateCriterionWeight,
  updateOptionScore,
} from './atlasEngine';

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number }
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function assertNoOverlaps(rects: Array<{ nodeId: string; x: number; y: number; w: number; h: number }>, label: string) {
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      assert.equal(
        rectsOverlap(rects[i], rects[j]),
        false,
        `${label}: nodes ${rects[i].nodeId} and ${rects[j].nodeId} overlapped`
      );
    }
  }
}

test('default Atlas state seeds strategy map, hydrates cleanly, and supports keyboard child/sibling/parent/reorder/indent/delete mutations', () => {
  const state = createDefaultAtlasState();
  assert.equal(state.rootId, 'an_root');
  assert.ok(state.nodes.length >= 10);
  assert.equal(state.criteria.length, 4);

  // Add child to option 1
  const childRes = addChildNode(state, 'an_opt_1', 'Referral Loop');
  assert.equal(childRes.state.nodes.length, state.nodes.length + 1);
  assert.ok(childRes.state.nodes.some((n) => n.id === childRes.newNodeId && n.parentId === 'an_opt_1'));

  // Add sibling next to option 1
  const sibRes = addSiblingNode(childRes.state, 'an_opt_1', 'Partner Marketplace');
  assert.equal(sibRes.state.nodes.length, childRes.state.nodes.length + 1);
  assert.ok(
    sibRes.state.nodes.some((n) => n.id === sibRes.newNodeId && n.parentId === 'an_root')
  );

  // Shift+Enter: insert parent above target branch
  const parentRes = insertParentNode(sibRes.state, 'an_opt_2', 'Enterprise Group');
  assert.ok(parentRes.newNodeId);
  const opt2AfterParent = parentRes.state.nodes.find((n) => n.id === 'an_opt_2');
  assert.equal(opt2AfterParent?.parentId, parentRes.newNodeId);

  // Alt+Up / Alt+Down sibling reorder
  const beforeTopSibs = state.nodes.filter((n) => n.parentId === 'an_root').map((n) => n.id);
  const reordered = reorderSiblingNode(state, beforeTopSibs[1], -1);
  const afterTopSibs = reordered.nodes.filter((n) => n.parentId === 'an_root').map((n) => n.id);
  assert.equal(afterTopSibs[0], beforeTopSibs[1]);
  assert.equal(afterTopSibs[1], beforeTopSibs[0]);

  // Indent & Outdent round-trip
  const indented = indentNode(state, 'an_opt_2');
  assert.equal(indented.nodes.find((n) => n.id === 'an_opt_2')?.parentId, 'an_opt_1');
  const outdented = outdentNode(indented, 'an_opt_2');
  assert.equal(outdented.nodes.find((n) => n.id === 'an_opt_2')?.parentId, 'an_root');

  // Floating Parking Lot dock round-trip
  const flt = addFloatingTopic(state, 'Unassigned Idea');
  assert.equal(flt.state.nodes.find((n) => n.id === flt.newNodeId)?.floating, true);
  const docked = dockFloatingNode(flt.state, flt.newNodeId, 'an_opt_1');
  assert.equal(docked.nodes.find((n) => n.id === flt.newNodeId)?.floating, false);
  assert.equal(docked.nodes.find((n) => n.id === flt.newNodeId)?.parentId, 'an_opt_1');

  // Deleting root is prevented; deleting a branch cascades to its descendants
  const keptRoot = deleteAtlasNode(sibRes.state, 'an_root');
  assert.equal(keptRoot.nodes.length, sibRes.state.nodes.length);

  const deletedOpt2 = deleteAtlasNode(sibRes.state, 'an_opt_2');
  assert.ok(!deletedOpt2.nodes.some((n) => n.id === 'an_opt_2' || n.parentId === 'an_opt_2'));

  // Hydration preserves stored studioData.atlas including extended fields
  const hydrated = hydrateAtlasState({
    id: 'scene_atlas_test',
    title: 'Strategy Atlas',
    folderId: 'folder_arch',
    tags: [],
    updatedAt: 'now',
    isFavorite: false,
    author: 'Tester',
    collaboratorsCount: 1,
    comments: [],
    elements: [],
    appType: 'atlas',
    studioData: { atlas: { ...deletedOpt2, viewMode: 'fishbone' } },
    appState: {
      viewBackgroundColor: '#ffffff',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      theme: 'light',
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 0,
      hachureGap: 5,
    },
  });
  assert.equal(hydrated.nodes.length, deletedOpt2.nodes.length);
  assert.equal(hydrated.viewMode, 'fishbone');
});

test('Radial Mind Map, Top-Down Org Tree, Fishbone, and Timeline layouts place all visible nodes with zero overlap', () => {
  const state = createDefaultAtlasState();

  const mindLayout = computeRadialMindMapLayout(state);
  assert.equal(mindLayout.rects.length, state.nodes.length);
  assertNoOverlaps(mindLayout.rects, 'RadialMindMap');

  const treeLayout = computeTopDownTreeLayout(state);
  assert.equal(treeLayout.rects.length, state.nodes.length);
  assertNoOverlaps(treeLayout.rects, 'OrgTree');

  const fishboneState = createDefaultAtlasState('atlas-fishbone-rca');
  const fishLayout = computeFishboneLayout(fishboneState);
  assert.equal(fishLayout.rects.length, fishboneState.nodes.length);
  assert.ok(fishLayout.spine);
  assertNoOverlaps(fishLayout.rects, 'FishboneRCA');

  const timelineState = createDefaultAtlasState('atlas-timeline-roadmap');
  const timelineLayout = computeTimelineLayout(timelineState);
  assert.equal(timelineLayout.rects.length, timelineState.nodes.length);
  assert.ok(timelineLayout.spine);
  assertNoOverlaps(timelineLayout.rects, 'TimelineRoadmap');

  // 2D Tree-Matrix projection returns structured rows for every descendant pillar/item
  const treeMatrix = computeTreeMatrixRows(state);
  assert.equal(treeMatrix.length, state.nodes.length - 1);

  // Collapse hides descendants and depth=1 collapses level-1 branches
  const collapsed = toggleCollapseNode(state, 'an_opt_1');
  const collapsedLayout = computeRadialMindMapLayout(collapsed);
  assert.equal(collapsedLayout.rects.length, state.nodes.length - 2);

  const depth1 = setExpandDepth(state, 1);
  const depth1Layout = computeTopDownTreeLayout(depth1);
  assert.equal(depth1Layout.rects.length, 5); // root + 4 top-level options

  // Focus branch includes target, ancestors, and descendants only
  const focused = getFocusBranchVisibleIds({ ...state, focusBranchId: 'an_opt_2' });
  assert.ok(focused);
  assert.ok(focused!.has('an_root'));
  assert.ok(focused!.has('an_opt_2'));
  assert.ok(focused!.has('an_opt_2_a'));
  assert.equal(focused!.has('an_opt_1'), false);
});

test('Checklist progress roll-ups, Org headcount roll-ups, WikiLink Knowledge Graph, and Excerpt spawning work accurately', () => {
  const orgState = createDefaultAtlasState('atlas-org-topology');
  const orgRollups = computeNodeRollupStats(orgState);
  assert.equal(orgRollups['an_root'].teamHeadcount, 6);
  assert.equal(orgRollups['an_root'].openHiringCount, 1);
  assert.equal(orgRollups['an_root'].progressPct, 50); // 2 done out of 4 checks total in org tree

  const stratState = createDefaultAtlasState();
  const withBoundary = toggleSubtreeBoundary(stratState, 'an_opt_2', 'Security Scope');
  assert.equal(withBoundary.boundaries?.length, 2);

  const withArc = addRelationArc(withBoundary, 'an_opt_1', 'an_opt_2', 'Shared auth');
  assert.equal(withArc.relations?.length, 2);

  // Spawn child insight from excerpt
  const excerpt = stratState.nodes[1].excerpts![0];
  const spawned = spawnChildInsightFromExcerpt(withArc, 'an_opt_1', excerpt);
  assert.ok(spawned.newNodeId);
  assert.ok(
    spawned.state.nodes
      .find((n) => n.id === spawned.newNodeId)
      ?.notesMarkdown.includes(excerpt.sourceTitle)
  );

  // Extract [[WikiLinks]] & build cross-board Knowledge Graph
  const parsedLinks = extractWikiLinksFromMarkdown(
    'Links to [[Self-Serve Team Onboarding]] and [[Zero-Trust Enterprise Vault]].'
  );
  assert.deepEqual(parsedLinks, ['Self-Serve Team Onboarding', 'Zero-Trust Enterprise Vault']);

  const kg = buildKnowledgeGraph('scene_curr', 'Q3 Expansion', stratState, [
    {
      id: 'scene_other',
      title: 'Design System Atlas',
      folderId: 'folder_arch',
      tags: [],
      updatedAt: 'now',
      isFavorite: false,
      author: 'Tester',
      collaboratorsCount: 1,
      comments: [],
      elements: [],
      appType: 'atlas',
      studioData: {
        atlas: {
          ...orgState,
          nodes: orgState.nodes.map((n, idx) =>
            idx === 0 ? { ...n, notesMarkdown: 'Depends on [[Self-Serve Team Onboarding]].' } : n
          ),
        },
      },
      appState: {
        viewBackgroundColor: '#ffffff',
        zoom: 1,
        scrollX: 0,
        scrollY: 0,
        gridSize: 20,
        theme: 'light',
        zenModeEnabled: false,
        viewModeEnabled: false,
        roughBowing: 0,
        hachureGap: 5,
      },
    },
  ]);

  assert.ok((kg.backlinksByNodeId['an_opt_1'] || []).length >= 2); // Root wikilink + external board wikilink
  assert.ok(kg.nodes.some((n) => n.kind === 'workspace_board' && n.sceneId === 'scene_other'));
});

test('Weighted Decision Matrix, sensitivity sweep, and rationale export evaluate accurately', () => {
  const state = createDefaultAtlasState();
  const initial = evaluateDecisionMatrix(state);

  assert.equal(initial.totalWeight, 100);
  assert.equal(initial.rows.length, 4);
  assert.equal(initial.winnerNodeId, 'an_opt_1'); // 5*35 + 5*25 + 4*25 + 5*15 = 475 / 100 = 4.75
  assert.equal(initial.rows[0].weightedAverage, 4.75);
  assert.equal(initial.rows[0].weightedPct, 95);

  // Sensitivity test: zeroing velocity & cranking revenue weight flips or shifts rankings cleanly
  const sensRevenue = evaluateDecisionMatrixSensitivity(state, 'crit_revenue', 3);
  assert.equal(sensRevenue.criterionId, 'crit_revenue');
  assert.ok(sensRevenue.rows.length === 4);

  const rationale = exportDecisionRationaleMarkdown('Q3 Strategy', state);
  assert.ok(rationale.includes('Decision Rationale'));
  assert.ok(rationale.includes('Self-Serve Team Onboarding'));

  // Boost an_opt_2 scores to 5 across all criteria -> becomes #1 winner
  let boosted = state;
  for (const crit of state.criteria) {
    boosted = updateOptionScore(boosted, 'an_opt_2', crit.id, 5);
  }
  const afterBoost = evaluateDecisionMatrix(boosted);
  assert.equal(afterBoost.winnerNodeId, 'an_opt_2');
  assert.equal(afterBoost.rows[0].weightedAverage, 5);

  // Add criterion & adjust weight
  const withCrit = addDecisionCriterion(afterBoost ? boosted : state, 'Strategic Moat', 30);
  assert.equal(withCrit.criteria.length, 5);
  const adjusted = updateCriterionWeight(withCrit, 'crit_risk', 10);
  assert.equal(
    adjusted.criteria.find((c) => c.id === 'crit_risk')?.weight,
    10
  );
});

test('Pitch sequence, Flashcard Anki export, Obsidian Canvas round-trip, SVG, Markdown, OPML, and AI payload builders work end-to-end', () => {
  const state = createDefaultAtlasState();
  const expanded = expandBranchWithSuggestions(state, 'an_opt_3');
  assert.equal(expanded.addedCount, 3);
  assert.equal(expanded.state.nodes.length, state.nodes.length + 3);

  const aiApplied = applyAiExpandedNodes(expanded.state, 'an_opt_2', {
    children: [{ title: 'Audit Log Export API', priority: 'P1', notes: 'SIEM streaming' }],
    parentPros: ['SOC2 compliant'],
  });
  assert.equal(aiApplied.addedCount, 1);

  const fromDoc = buildAtlasFromExtractedDoc({
    rootTitle: 'Extracted Architecture PRD',
    summary: 'Key themes extracted from PRD',
    branches: [
      {
        title: 'Offline Vault',
        priority: 'P1',
        quote: 'Must persist snapshots cleanly in IndexedDB.',
        children: [{ title: 'Compaction Worker', priority: 'P2' }],
      },
    ],
  });
  assert.equal(fromDoc.nodes.length, 3);

  const pitchSteps = buildPitchSequence(state);
  assert.equal(pitchSteps.length, state.nodes.length);
  assert.equal(pitchSteps[0].nodeId, state.rootId);

  const cards = extractFlashcardsFromAtlas(state);
  assert.ok(cards.length >= 6);
  const ankiCsv = exportFlashcardsToAnkiCsv('Q3 Strategy', state);
  assert.ok(ankiCsv.startsWith('Front,Back,Tags'));

  const obsidianJson = exportAtlasToObsidianCanvas('Q3 Strategy', state);
  const reimported = importObsidianCanvasToAtlas(obsidianJson, 'Reimported');
  assert.equal(reimported.nodes.length, state.nodes.length);

  const svg = exportAtlasToSvg('Q3 Strategy', state);
  assert.ok(svg.includes('<svg'));
  assert.ok(svg.includes('Self-Serve Team Onboarding'));

  const brief = synthesizeSubtreeBrief('Q3 Strategy', expanded.state, 'an_root');
  assert.ok(brief.includes('Executive Synthesis'));
  assert.ok(brief.includes('Weighted Decision Recommendation'));

  const md = exportAtlasToMarkdown('Q3 Strategy', state);
  assert.ok(md.includes('# Q3 Strategy'));
  assert.ok(md.includes('Self-Serve Team Onboarding'));
  assert.ok(md.includes('## Decision Matrix Ranking'));

  const opml = exportAtlasToOpml('Q3 Strategy', state);
  assert.ok(opml.includes('<opml version="2.0">'));
  assert.ok(opml.includes('Q3 Enterprise Expansion Strategy'));
  assert.ok(opml.includes('</opml>'));

  const parsed = parseMarkdownOutlineToAtlas(
    '- Growth Engine\n  - Referral Program\n  - Templates\n- Enterprise Vault\n  - SAML SSO',
    'Parsed Strategy'
  );
  assert.equal(parsed.nodes.length, 6); // root + 2 branches + 3 leaves
  assert.equal(parsed.nodes[0].title, 'Parsed Strategy');

  const preview = syncAtlasToPreviewElements('Q3 Strategy', state);
  assert.ok(preview.length >= 6);
});

test('Studio 7 SRE Topology template, VPC boundary offsets, dependency trace, blast radius, SLA breach, and cloud inference work cleanly', () => {
  const topo = createDefaultAtlasState('atlas-service-topology');
  assert.equal(topo.viewMode, 'topology');
  assert.ok(topo.nodes.length >= 7);

  const layout = computeTopologyLayout(topo);
  assertNoOverlaps(layout.rects, 'SRE Topology');
  assert.ok(layout.vpcZones.length >= 3);

  const moved = computeTopologyLayout({
    ...topo,
    vpcOffsets: { 'Prod VPC · us-east-1': { dx: 45, dy: 30 } },
  });
  const baseGw = layout.rects.find((r) => r.nodeId === 'an_root')!;
  const movedGw = moved.rects.find((r) => r.nodeId === 'an_root')!;
  assert.equal(movedGw.x - baseGw.x, 45);
  assert.equal(movedGw.y - baseGw.y, 30);

  const trace = traceServiceDependencies(topo, 'an_db_redis');
  assert.ok(trace.upstreamIds.has('an_svc_auth'));
  assert.ok(trace.upstreamIds.has('an_svc_billing'));
  assert.ok(trace.upstreamIds.has('an_root'));

  const blast = simulateBlastRadius(topo, 'an_db_redis');
  assert.ok(blast.impactedIds.has('an_db_redis'));
  assert.ok(blast.impactedIds.has('an_root'));
  assert.ok(blast.impactedTier1Count >= 3);
  assert.ok(blast.impactedSlaCount >= 3);

  assert.equal(isSlaMetricBreached('p99: 42ms · 99.99%', 'healthy'), false);
  assert.equal(isSlaMetricBreached('p99: 210ms · 99.99%', 'healthy'), true);
  assert.equal(isSlaMetricBreached('p99: 42ms · 99.10%', 'healthy'), true);
  assert.equal(isSlaMetricBreached('p99: 12ms · 99.99%', 'outage'), true);

  assert.equal(inferNodeCloudProvider(topo.nodes.find((n) => n.id === 'an_svc_risk')!), 'gcp');
  assert.equal(inferNodeCloudProvider(topo.nodes.find((n) => n.id === 'an_onprem_core')!), 'on-prem');

  const pgMatch = getMatchingFilterNodeIds({ ...topo, searchQuery: 'Postgres' });
  assert.ok(pgMatch?.has('an_db_postgres'));
  const zeroMatch = getMatchingFilterNodeIds({ ...topo, searchQuery: 'nonexistent_xyz' });
  assert.equal(zeroMatch?.size, 0);
});

test('Structured SLA numeric thresholds, URL sanitizer, Readiness scorecard, Circular dependency detector, Backstage YAML round-trip, Telemetry ingest, and Team rollups', () => {
  // 1. Structured numeric SLA & breach evaluation
  const formatted = formatStructuredSlaMetric({
    observedP99Ms: 350,
    targetP99Ms: 100,
    availabilityPct: 99.95,
    targetUptimePct: 99.9,
  });
  assert.match(formatted.slaMetric, /350ms/);
  assert.equal(formatted.breached, true);
  assert.equal(
    isSlaMetricBreached('p99: 40ms · 99.99%', 'healthy', false, {
      observedP99Ms: 40,
      targetP99Ms: 100,
      availabilityPct: 99.99,
      targetUptimePct: 99.9,
    }),
    false
  );
  assert.equal(
    evaluateNodeSlaBreach({
      ...createDefaultAtlasState('atlas-service-topology').nodes[0],
      observedP99Ms: 350,
      targetP99Ms: 100,
      healthStatus: 'healthy',
    }),
    true
  );

  // 2. URL sanitizer rejects javascript: / data: and preserves http(s)
  assert.equal(sanitizeSafeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeHttpUrl('data:text/html,<script>1</script>'), null);
  assert.equal(sanitizeSafeHttpUrl('https://runbooks.internal/checkout'), 'https://runbooks.internal/checkout');
  assert.equal(isDarkHexColor('#111827'), true);
  assert.equal(isDarkHexColor('#f8fafc'), false);

  // 3. Production Readiness Scorecard (0-100% Gold/Silver/Bronze)
  const topo = createDefaultAtlasState('atlas-service-topology');
  const goldNode = topo.nodes.find((n) => n.id === 'an_root')!;
  const goldScore = computeServiceReadinessScore(goldNode);
  assert.equal(goldScore.scorePct, 100);
  assert.equal(goldScore.tier, 'Gold');

  const sparseScore = computeServiceReadinessScore({
    ...goldNode,
    runbookUrl: 'javascript:alert(1)',
    repoUrl: '',
    onCall: '',
    targetP99Ms: undefined,
    targetUptimePct: undefined,
    slaMetric: '',
  });
  assert.equal(sparseScore.scorePct, 20);
  assert.equal(sparseScore.tier, 'Bronze');

  // 4. Circular Dependency Detector
  const cleanCycles = detectCircularDependencies(topo);
  assert.equal(cleanCycles.hasCycle, false);
  const withCycle = addRelationArc(topo, 'an_db_redis', 'an_root', 'Feedback Loop');
  const detectedCycles = detectCircularDependencies(withCycle);
  assert.equal(detectedCycles.hasCycle, true);
  assert.ok(detectedCycles.cycleEdgeIds.size >= 1);
  assert.ok(detectedCycles.cyclePaths.length >= 1);

  // 5. Backstage catalog-info.yaml export & import round-trip
  const yaml = exportAtlasToBackstageYaml('Core Checkout Platform', topo);
  assert.ok(yaml.includes('apiVersion: backstage.io/v1alpha1'));
  assert.ok(yaml.includes('dependsOn:'));
  const reimported = importBackstageYamlToAtlas(yaml, 'Core Checkout');
  assert.equal(reimported.viewMode, 'topology');
  assert.equal(reimported.nodes.length, topo.nodes.length);
  assert.ok(reimported.nodes.some((n) => n.title === 'API Gateway Edge' && n.serviceTier === 'Tier-1'));

  // 6. Telemetry JSON Snapshot Ingestor
  const snapshotJson = JSON.stringify([
    { id: 'an_db_postgres', p99Ms: 420, targetP99Ms: 120, errorRate: 7.2, status: 'outage' },
    { title: 'Billing & Ledger API', p99Ms: 145, targetP99Ms: 100, errorRate: 1.5 },
  ]);
  const ingested = ingestTelemetrySnapshot(topo, snapshotJson);
  assert.equal(ingested.error, undefined);
  assert.equal(ingested.updatedCount, 2);
  assert.ok(ingested.breachedCount >= 2);
  const pgAfter = ingested.state.nodes.find((n) => n.id === 'an_db_postgres')!;
  assert.equal(pgAfter.healthStatus, 'outage');
  assert.equal(pgAfter.observedP99Ms, 420);
  assert.equal(pgAfter.slaBreached, true);

  // 7. Team Catalog Rollups
  const rollups = computeTeamCatalogRollups(ingested.state);
  assert.ok(rollups.length >= 2);
  assert.ok(rollups.some((r) => r.outageCount >= 1 && r.monthlyCostUsd > 0));
});

test('AI-Native Atlas: promote-children delete, focus breadcrumbs, topology cost rollup, RAG index, and non-destructive patch applier', () => {
  const state = createDefaultAtlasState('atlas-service-topology');
  const firstChild = state.nodes.find((n) => n.parentId === state.rootId)!;
  const grandchildRes = addChildNode(state, firstChild.id, 'Token Bucket Limiter');
  const withGrandchild = grandchildRes.state;
  const grandchildId = grandchildRes.newNodeId!;

  // 1. Focus breadcrumbs trace root -> child -> grandchild
  const path = getAtlasNodeAncestryPath(withGrandchild, grandchildId);
  assert.equal(path.length, 3);
  assert.equal(path[0].id, withGrandchild.rootId);
  assert.equal(path[2].id, grandchildId);

  // 2. Delete & promote children preserves grandchild under root
  const promoted = deleteAtlasNodePromoteChildren(withGrandchild, firstChild.id);
  assert.equal(promoted.nodes.some((n) => n.id === firstChild.id), false);
  const rehomed = promoted.nodes.find((n) => n.id === grandchildId)!;
  assert.equal(rehomed.parentId, withGrandchild.rootId);

  // 3. Topology cost rollup aggregates monthlyCostUsd by cloud/env
  const cost = computeTopologyCostRollup(state);
  assert.ok(cost.totalMonthlyUsd > 0);
  assert.ok(cost.serviceCount >= 1);

  // 4. RAG index cites exact [nodeId] tokens
  const rag = buildAtlasRagIndex(state);
  assert.ok(rag.includes(`[${state.rootId}]`));

  // 5. applyAtlasAiEditPatch adds, updates, relates, and blocks root deletion
  const patched = applyAtlasAiEditPatch(state, {
    summary: 'Add Event Bus to decouple services',
    addNodes: [
      {
        parentId: state.rootId,
        title: 'Kafka Event Bus',
        serviceTier: 'Tier-1',
        cloudProvider: 'aws',
        monthlyCostUsd: 650,
      },
    ],
    updateNodes: [
      {
        id: firstChild.id,
        onCall: '@platform-sre',
        runbookUrl: 'javascript:alert(1)',
      },
    ],
    removeNodeIds: [state.rootId], // must be ignored!
    addRelations: [{ fromId: firstChild.id, toId: state.rootId, label: 'Health Ping' }],
  });
  assert.equal(patched.delta.addedNodes, 1);
  assert.equal(patched.delta.updatedNodes, 1);
  assert.equal(patched.delta.removedNodes, 0);
  assert.ok(patched.nextState.nodes.some((n) => n.id === state.rootId));
  const updatedChild = patched.nextState.nodes.find((n) => n.id === firstChild.id)!;
  assert.equal(updatedChild.onCall, '@platform-sre');
  assert.notEqual(updatedChild.runbookUrl, 'javascript:alert(1)');
});

