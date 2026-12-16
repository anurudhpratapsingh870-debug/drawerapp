import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAutoLayoutToArtboard,
  applyLayoutToArtboard,
  auditArtboardAccessibility,
  autoFixNodeContrast,
  buildArtboardsFromGeminiPayload,
  captureArtboardBaseline,
  computeArtboardBaselineDiff,
  computeContrastRatio,
  computeDesignSystemAudit,
  computeElementSpacingGuides,
  createDefaultFrameState,
  createInstanceFromMaster,
  createNodeFromKit,
  detachComponentInstance,
  duplicateArtboardNode,
  emitArtboardReactTailwind,
  emitArtboardSpecMarkdown,
  emitArtboardSvg,
  emitNodeCssTokens,
  emitNodeFlutter,
  emitNodeHtmlCss,
  emitNodeReactTailwind,
  emitNodeSwiftUi,
  emitStandaloneHtmlPrototype,
  evaluatePrototypeInteraction,
  exportTokensToCssVariables,
  exportTokensToW3cJson,
  findMatchingNodeRefs,
  generateAiUiFlow,
  getInitialPrototypeVars,
  hydrateFrameState,
  importW3cTokensJson,
  promoteNodeToMaster,
  propagateMasterToInstances,
  reflowArtboardToPreset,
  reorderArtboardNode,
  resolvePrototypeNavigation,
  snapToGrid,
  syncFrameToPreviewElements,
} from './frameEngine';

test('default Frame state seeds 3 linked artboards and hydrates cleanly', () => {
  const state = createDefaultFrameState();
  assert.equal(state.artboards.length, 3);
  assert.ok(state.edges.length >= 4);
  assert.equal(state.artboards[0].isStartScreen, true);
  assert.ok((state.components || []).length >= 1);
  assert.ok((state.prototypeVariables || []).length >= 2);

  const hydrated = hydrateFrameState({ studioData: { frame: state } });
  assert.equal(hydrated.artboards.length, 3);
  assert.equal(hydrated.edges.length, state.edges.length);

  const fallback = hydrateFrameState({ studioData: undefined });
  assert.equal(fallback.artboards.length, 3);
});

test('snapToGrid, applyAutoLayoutToArtboard, and 2D CSS Grid layout compute clean geometry', () => {
  assert.equal(snapToGrid(27, 8, true), 24);
  assert.equal(snapToGrid(29, 8, true), 32);
  assert.equal(snapToGrid(27, 8, false), 27);

  const state = createDefaultFrameState();
  const ab = { ...state.artboards[0], layoutMode: 'auto-vertical' as const, padding: 24, gap: 16 };
  const laid = applyAutoLayoutToArtboard(ab);
  assert.equal(laid.nodes[0].x, 24);
  assert.equal(laid.nodes[0].y, 24);
  assert.equal(laid.nodes[1].y, 24 + laid.nodes[0].height + 16);
  assert.equal(laid.nodes[1].width, ab.width - 48);

  const gridAb = applyLayoutToArtboard({
    ...state.artboards[1],
    layoutMode: 'css-grid',
    gridColumns: 2,
    padding: 20,
    gap: 12,
  });
  const m1 = gridAb.nodes.find((n) => n.id === 'fn_2_m1');
  const m2 = gridAb.nodes.find((n) => n.id === 'fn_2_m2');
  assert.ok(m1 && m2);
  assert.equal(m1.y, m2.y);
  assert.ok(m2.x > m1.x);

  const horizAb = applyLayoutToArtboard({
    ...state.artboards[1],
    layoutMode: 'auto-horizontal',
    padding: 20,
    gap: 12,
  });
  assert.ok(horizAb.nodes.every((n) => n.x + n.width <= horizAb.width));
});

test('reflowArtboardToPreset converts Desktop artboard cleanly to Mobile and respects constraints', () => {
  const desktopState = createDefaultFrameState('frame-saas-dashboard');
  const source = {
    ...desktopState.artboards[0],
    nodes: desktopState.artboards[0].nodes.map((n, idx) =>
      idx === 0 ? { ...n, constraints: { horizontal: 'center' as const, vertical: 'top' as const } } : n
    ),
  };
  assert.equal(source.preset, 'desktop');

  const mobile = reflowArtboardToPreset(source, 'mobile', desktopState.artboards);
  assert.equal(mobile.preset, 'mobile');
  assert.equal(mobile.width, 390);
  assert.equal(mobile.nodes.length, source.nodes.length);
  for (const n of mobile.nodes) {
    assert.ok(n.x + n.width <= mobile.width, `Node ${n.label} overflows mobile width`);
  }
});

test('resolvePrototypeNavigation and stateful conditional prototype evaluation work end-to-end', () => {
  const state = createDefaultFrameState();
  const nav = resolvePrototypeNavigation(state, 'ab_welcome', 'fn_1_cta', 'click');
  assert.ok(nav);
  assert.equal(nav.targetArtboard.id, 'ab_home');
  assert.equal(nav.edge.transition, 'slide-left');

  const missing = resolvePrototypeNavigation(state, 'ab_welcome', 'nonexistent', 'click');
  assert.equal(missing, null);

  // Stateful variable mutation + conditional branching
  const vars = getInitialPrototypeVars(state);
  assert.equal(vars.isSignedIn, false);
  const eval1 = evaluatePrototypeInteraction(state, 'ab_welcome', 'fn_1_cta', 'click', vars);
  assert.ok(eval1);
  assert.equal(eval1.nextVars.isSignedIn, true);
  assert.equal(eval1.targetArtboard?.id, 'ab_home');

  const branchedState = {
    ...state,
    edges: state.edges.map((e) =>
      e.id === 'pe_3'
        ? {
            ...e,
            condition: { variableName: 'isProTeam', operator: '==' as const, value: true },
            targetArtboardId: 'ab_welcome',
            fallbackTargetArtboardId: 'ab_upgrade',
          }
        : e
    ),
  };
  const evalFalse = evaluatePrototypeInteraction(branchedState, 'ab_home', 'fn_2_upgrade', 'click', {
    isProTeam: false,
  });
  assert.equal(evalFalse?.branchMatched, false);
  assert.equal(evalFalse?.targetArtboard?.id, 'ab_upgrade');

  const evalTrue = evaluatePrototypeInteraction(branchedState, 'ab_home', 'fn_2_upgrade', 'click', {
    isProTeam: true,
  });
  assert.equal(evalTrue?.branchMatched, true);
  assert.equal(evalTrue?.targetArtboard?.id, 'ab_welcome');
});

test('W3C design tokens export/import, Master Components propagation, and WCAG 2.2 contrast auditor', () => {
  const state = createDefaultFrameState();
  const cssVars = exportTokensToCssVariables(state.tokens);
  assert.match(cssVars, /--calque-color-surface:/);

  const w3c = exportTokensToW3cJson(state.tokens);
  assert.match(w3c, /"\$type": "color"/);

  const imported = importW3cTokensJson(
    JSON.stringify({ color: { accent: { $value: '#111111' } }, dimension: { radiusMd: { $value: '16px' } } }),
    state.tokens
  );
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.tokens.radiusScale, 16);
    assert.equal(imported.tokens.modes?.light.accent, '#111111');
  }

  // Promote Master -> Create Instance -> Propagate Master Update -> Detach
  const promoted = promoteNodeToMaster(state, 'ab_welcome', 'fn_1_secondary', 'Secondary Action');
  assert.ok(promoted);
  const inst = createInstanceFromMaster(promoted.state, promoted.master.id, 'ab_home');
  assert.ok(inst);
  assert.equal(inst.node.masterId, promoted.master.id);

  const masterNodeUpdated = {
    ...promoted.state.artboards[0].nodes.find((n) => n.id === 'fn_1_secondary')!,
    radius: 16,
    stateVariant: 'hover' as const,
  };
  const synced = propagateMasterToInstances(inst.state, promoted.master.id, masterNodeUpdated);
  assert.ok(synced.updatedCount >= 1);
  const updatedInst = synced.state.artboards[1].nodes.find((n) => n.id === inst.node.id);
  assert.equal(updatedInst?.radius, 16);
  assert.equal(updatedInst?.stateVariant, 'hover');

  const matches = findMatchingNodeRefs(synced.state, updatedInst!);
  assert.ok(matches.length >= 2);

  const detached = detachComponentInstance(synced.state, 'ab_home', inst.node.id);
  assert.equal(detached.artboards[1].nodes.find((n) => n.id === inst.node.id)?.masterId, undefined);

  const dsAudit = computeDesignSystemAudit(synced.state);
  assert.ok(dsAudit.totalNodes > 0 && dsAudit.componentAdoptionPct > 0);

  // WCAG 2.2 contrast + auto-fix
  assert.equal(computeContrastRatio('#000000', '#ffffff').ratio, 21);
  assert.equal(computeContrastRatio('#000000', '#ffffff').grade, 'AAA');
  const poor = computeContrastRatio('#cccccc', '#ffffff');
  assert.equal(poor.grade, 'Fail');

  const brokenAb = {
    ...state.artboards[0],
    nodes: state.artboards[0].nodes.map((n, i) =>
      i === 0 ? { ...n, textColor: '#e5e5e5' } : n
    ),
  };
  const report = auditArtboardAccessibility(brokenAb, state.tokens);
  assert.ok(report.failCount >= 1);
  const fixedNode = autoFixNodeContrast(brokenAb.nodes[0], state.tokens);
  assert.equal(fixedNode.textColor, '#000000');
});

test('Dev Inspect spacing guides, baseline diff, multi-target code emitters, SVG/HTML export, and layers work end-to-end', () => {
  const state = createDefaultFrameState();
  const ab = state.artboards[0];
  const hero = ab.nodes[1];

  const guides = computeElementSpacingGuides(ab, hero);
  assert.equal(guides.left, 24);
  assert.equal(guides.top, 96);
  assert.ok(guides.nearestAboveGap !== null && guides.nearestAboveGap >= 0);

  const tw = emitNodeReactTailwind(ab.nodes[3], state.tokens);
  assert.match(tw, /<button/);
  assert.match(tw, /Continue to Workspace/);

  const css = emitNodeHtmlCss(ab.nodes[3], state.tokens);
  assert.match(css, /border-radius:/);

  const cssTokens = emitNodeCssTokens(ab.nodes[3], state.tokens);
  assert.match(cssTokens, /var\(--calque-color-/);

  const swift = emitNodeSwiftUi(ab.nodes[3], state.tokens);
  assert.match(swift, /Button\(action:/);

  const flutter = emitNodeFlutter(ab.nodes[3], state.tokens);
  assert.match(flutter, /BoxDecoration/);

  const specMd = emitArtboardSpecMarkdown(ab, state.tokens);
  assert.match(specMd, /WCAG 2\.2 A11y Score/);

  const svg = emitArtboardSvg(ab, state.tokens);
  assert.match(svg, /<svg xmlns=/);

  const html = emitStandaloneHtmlPrototype('Mobile App UI', state);
  assert.match(html, /<!DOCTYPE html>/);

  const fullComp = emitArtboardReactTailwind(ab, state.tokens);
  assert.match(fullComp, /export function WorkspaceSignIn/);

  // Dev Mode baseline diff
  const snapped = captureArtboardBaseline(ab, 'v1.1');
  const edited = {
    ...snapped,
    nodes: snapped.nodes.map((n, idx) => (idx === 0 ? { ...n, label: 'Updated Nav Title' } : n)),
  };
  const diff = computeArtboardBaselineDiff(edited);
  assert.equal(diff.hasBaseline, true);
  assert.equal(diff.modified.length, 1);

  // Layer reorder & duplicate
  const reordered = reorderArtboardNode(ab, ab.nodes[1].id, 'up');
  assert.equal(reordered.nodes[0].id, ab.nodes[1].id);
  const dup = duplicateArtboardNode(ab, ab.nodes[0].id);
  assert.ok(dup && dup.artboard.nodes.length === ab.nodes.length + 1);

  const inserted = createNodeFromKit('table', ab, 8);
  assert.equal(inserted.type, 'table');

  const aiFlow = generateAiUiFlow('Team Billing Setup', state.artboards, 'mobile');
  assert.equal(aiFlow.artboards.length, 2);
  assert.equal(aiFlow.edges.length, 2);

  const geminiFlow = buildArtboardsFromGeminiPayload(
    [
      {
        name: 'Checkout Step 1',
        nodes: [
          { type: 'navbar', label: 'Checkout' },
          { type: 'button', label: 'Pay Now', variant: 'primary' },
        ],
      },
      {
        name: 'Receipt',
        nodes: [{ type: 'card', label: 'Payment Confirmed' }],
      },
    ],
    state.artboards,
    'mobile'
  );
  assert.equal(geminiFlow.artboards.length, 2);
  assert.equal(geminiFlow.edges.length, 1);

  const previewEls = syncFrameToPreviewElements('Mobile App UI', state);
  assert.ok(previewEls.length >= 10);
});

