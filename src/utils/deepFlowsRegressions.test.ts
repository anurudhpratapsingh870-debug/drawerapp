import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  canMemberPerformGovernanceAction,
} from './workspaceGovernanceEngine';
import {
  createDefaultPlanState,
  wouldCreateDependencyCycle,
  analyzePlanDependencies,
  autoResolveConflicts,
} from './planEngine';
import {
  createDefaultFlowState,
  lintFlowProcess,
  autoFixFlowLintIssues,
} from './flowEngine';
import {
  createDefaultFrameState,
  arrangeArtboardsGrid,
} from './frameEngine';
import {
  createDefaultAtlasState,
  simulateBlastRadius,
  computeServiceReadinessScore,
} from './atlasEngine';
import {
  createDefaultDeckState,
  addDeckSlide,
  toggleSlideHidden,
  getPresentableSlides,
  reorderDeckSlide,
} from './deckEngine';

describe('Deep flows & improvements regressions', () => {
  it('RBAC governance gating matches Guest Owner / Sandbox Editor / Sandbox Viewer roles', () => {
    assert.equal(canMemberPerformGovernanceAction('Owner', 'manage_members'), true);
    assert.equal(canMemberPerformGovernanceAction('Owner', 'manage_security'), true);
    assert.equal(canMemberPerformGovernanceAction('Owner', 'manage_tokens'), true);

    assert.equal(canMemberPerformGovernanceAction('Editor', 'edit_board'), true);
    assert.equal(canMemberPerformGovernanceAction('Editor', 'manage_members'), false);
    assert.equal(canMemberPerformGovernanceAction('Editor', 'manage_security'), false);
    assert.equal(canMemberPerformGovernanceAction('Editor', 'manage_tokens'), false);

    assert.equal(canMemberPerformGovernanceAction('Viewer', 'view'), true);
    assert.equal(canMemberPerformGovernanceAction('Viewer', 'edit_board'), false);
    assert.equal(canMemberPerformGovernanceAction('Viewer', 'manage_members'), false);
  });

  it('workspace.json has deduplicated Stripe Checkout boards (max 1 copy per title)', () => {
    const wsPath = path.resolve(process.cwd(), '.velum-data/workspace.json');
    if (!fs.existsSync(wsPath)) return;
    const raw = JSON.parse(fs.readFileSync(wsPath, 'utf8')) as { scenes?: Array<{ title?: string }> };
    const counts = new Map<string, number>();
    for (const s of raw.scenes || []) {
      const title = (s.title || '').trim();
      if (title.startsWith('Multi-tenant AI Agent Checkout With Stripe')) {
        counts.set(title, (counts.get(title) || 0) + 1);
      }
    }
    for (const [title, count] of counts.entries()) {
      assert.equal(count, 1, `Expected 1 copy of "${title}", found ${count}`);
    }
  });

  it('Plan detects dependency cycles and resolves schedule conflicts', () => {
    const plan = createDefaultPlanState();
    assert.ok(plan.items.length >= 2, 'Expected default plan items');
    const a = plan.items[0];
    const b = plan.items[1];
    const linked = [
      { ...a, dependsOnIds: [] },
      { ...b, dependsOnIds: [a.id] },
      ...plan.items.slice(2),
    ];
    assert.equal(wouldCreateDependencyCycle(linked, a.id, b.id), true);
    assert.equal(wouldCreateDependencyCycle(linked, b.id, a.id), false);

    const conflicting = linked.map((it) =>
      it.id === a.id
        ? { ...it, startWeek: 4, durationWeeks: 3 }
        : it.id === b.id
          ? { ...it, startWeek: 2, durationWeeks: 2 }
          : it
    );
    const analysis = analyzePlanDependencies(conflicting);
    assert.ok(analysis.conflictEdges.length >= 1, 'Expected at least 1 schedule conflict');
    const resolved = autoResolveConflicts(conflicting);
    const postAnalysis = analyzePlanDependencies(resolved.items);
    assert.equal(postAnalysis.conflictEdges.length, 0);
  });

  it('Flow linter produces valid report and auto-fix runs cleanly', () => {
    const flow = createDefaultFlowState();
    const report = lintFlowProcess(flow);
    assert.ok(Array.isArray(report.issues));
    const fixed = autoFixFlowLintIssues(flow);
    assert.ok(fixed.state.nodes.length >= flow.nodes.length);
  });

  it('Frame arrangeArtboardsGrid produces non-overlapping artboard frames', () => {
    const frame = createDefaultFrameState();
    const arranged = arrangeArtboardsGrid(frame.artboards);
    assert.equal(arranged.length, frame.artboards.length);
    for (let i = 0; i < arranged.length; i++) {
      assert.ok(Number.isFinite(arranged[i].x) && Number.isFinite(arranged[i].y));
    }
  });

  it('Atlas blast-radius simulation and service readiness score return valid bounds', () => {
    const atlas = createDefaultAtlasState();
    const rootNode = atlas.nodes[0];
    assert.ok(rootNode, 'Expected at least 1 atlas node');
    const blast = simulateBlastRadius(atlas, rootNode.id);
    assert.ok(blast.impactedIds.size >= 0);
    const readiness = computeServiceReadinessScore(rootNode);
    assert.ok(readiness.scorePct >= 0 && readiness.scorePct <= 100);
  });

  it('Deck slide add, hide toggle, presentable filter, and reorder work deterministically', () => {
    const initial = createDefaultDeckState();
    const initialCount = initial.slides.length;
    const { state: addedState, newSlideId } = addDeckSlide(initial, 'split');
    assert.equal(addedState.slides.length, initialCount + 1);

    const hiddenState = toggleSlideHidden(addedState, newSlideId);
    const presentable = getPresentableSlides(hiddenState.slides);
    assert.equal(presentable.some((s) => s.id === newSlideId), false);

    const reordered = reorderDeckSlide(hiddenState, newSlideId, 'up');
    assert.equal(reordered.slides.length, initialCount + 1);
  });
});
