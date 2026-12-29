import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_PRESETS,
  FRAME_TEXT_STYLE_PRESETS,
  alignArtboardNodes,
  applyAutoLayoutToArtboard,
  applyFrameAiEditPatch,
  applyLayoutToArtboard,
  arrangeArtboardsGrid,
  auditArtboardAccessibility,
  autoFixNodeContrast,
  bringNodeToFront,
  buildArtboardsFromGeminiPayload,
  captureArtboardBaseline,
  computeArtboardBaselineDiff,
  computeContrastRatio,
  computeDesignSystemAudit,
  computeElementSpacingGuides,
  computeSiblingDistanceGuides,
  computeSmartAnimateMatches,
  createDefaultFrameState,
  createFloraExhibitionFrameState,
  createInstanceFromMaster,
  createNodeFromKit,
  detachComponentInstance,
  distributeArtboardNodes,
  duplicateArtboardNode,
  duplicateArtboardResponsivePair,
  emitArtboardCssTokens,
  emitArtboardHtmlCss,
  emitArtboardReactTailwind,
  emitArtboardSpecMarkdown,
  emitArtboardSvg,
  emitNodeCssTokens,
  emitNodeFlutter,
  emitNodeHtmlCss,
  emitNodeReactTailwind,
  emitNodeSvg,
  emitNodeSwiftUi,
  emitStandaloneHtmlPrototype,
  evaluatePrototypeInteraction,
  exportTokensToCssVariables,
  exportTokensToTailwindV4Theme,
  exportTokensToW3cJson,
  findMatchingNodeRefs,
  generateAiUiFlow,
  getInitialPrototypeVars,
  getNextArtboardPrefixNumber,
  getNodeTailwindClasses,
  groupArtboardNodes,
  hydrateFrameState,
  importW3cTokensJson,
  interpolateFrameVariables,
  moveLayerInStack,
  moveNodeBetweenArtboards,
  normalizeSeededArtboards,
  promoteNodeToMaster,
  propagateMasterToInstances,
  reflowArtboardToPreset,
  reorderArtboardNode,
  reorderNodeByDropPosition,
  resetInstanceOverrides,
  resizeArtboardWidthWithReflow,
  resolveNodeEffectiveContrast,
  resolvePrototypeNavigation,
  rotateArtboardOrientation,
  sanitizeCustomFrameHtml,
  snapHexColorsToTokens,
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
    width: 820,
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

  // Responsive adaptive 1-col stacking on narrow mobile screens (< 520px)
  const mobileGridAb = applyLayoutToArtboard({
    ...state.artboards[1],
    width: 393,
    layoutMode: 'css-grid',
    gridColumns: 2,
    padding: 20,
    gap: 12,
  });
  const mobM1 = mobileGridAb.nodes.find((n) => n.id === 'fn_2_m1');
  const mobM2 = mobileGridAb.nodes.find((n) => n.id === 'fn_2_m2');
  assert.ok(mobM1 && mobM2);
  assert.ok(mobM2.y > mobM1.y);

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
  assert.equal(mobile.width, 393);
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

test('Studio 5 QA Parity: responsive presets, auto-layout shrink, reorder drag, cross-frame move, orientation, distance guides, disabled contrast, and vector SVG slicing', () => {
  // 1. Updated Device Presets
  assert.equal(DEVICE_PRESETS.mobile.width, 393);
  assert.equal(DEVICE_PRESETS.mobile.height, 852);
  assert.equal(DEVICE_PRESETS.tablet.width, 820);
  assert.equal(DEVICE_PRESETS.tablet.height, 1180);
  assert.equal(DEVICE_PRESETS.desktop.width, 1440);
  assert.equal(DEVICE_PRESETS.desktop.height, 900);

  // 2. Auto-layout height shrinks on item removal
  const state = createDefaultFrameState();
  const tallAb = applyLayoutToArtboard({
    ...state.artboards[0],
    layoutMode: 'auto-vertical',
    minHeight: 852,
    nodes: [
      ...state.artboards[0].nodes,
      {
        id: 'fn_extra_1',
        type: 'card',
        label: 'Extra 1',
        x: 24,
        y: 600,
        width: 345,
        height: 300,
      },
      {
        id: 'fn_extra_2',
        type: 'card',
        label: 'Extra 2',
        x: 24,
        y: 860,
        width: 345,
        height: 300,
      },
    ],
  });
  assert.ok(tallAb.height > 1000);
  const shrunkAb = applyLayoutToArtboard({
    ...tallAb,
    nodes: tallAb.nodes.filter((n) => n.id !== 'fn_extra_1' && n.id !== 'fn_extra_2'),
  });
  assert.equal(shrunkAb.height, 852);

  // 3. Reorder by drop position
  const reordered = reorderNodeByDropPosition(shrunkAb, shrunkAb.nodes[0].id, 100, 999);
  assert.equal(reordered.nodes[reordered.nodes.length - 1].id, shrunkAb.nodes[0].id);

  // 4. Move node between artboards
  const movedState = moveNodeBetweenArtboards(
    state,
    state.artboards[0].id,
    state.artboards[1].id,
    state.artboards[0].nodes[0].id,
    24,
    24
  );
  assert.equal(
    movedState.artboards[0].nodes.some((n) => n.id === state.artboards[0].nodes[0].id),
    false
  );
  assert.equal(
    movedState.artboards[1].nodes.some((n) => n.id === state.artboards[0].nodes[0].id),
    true
  );

  // 5. Orientation rotation
  const rotated = rotateArtboardOrientation(state.artboards[0]);
  assert.equal(rotated.width, state.artboards[0].height);
  assert.equal(rotated.height, state.artboards[0].width);

  // 6. Breakpoint width resize with reflow
  const resized = resizeArtboardWidthWithReflow(state.artboards[0], 500);
  assert.equal(resized.width, 500);
  for (const n of resized.nodes) {
    assert.ok(n.x + n.width <= 500, `Node ${n.label} exceeds 500px artboard width`);
  }

  // 7. Sibling distance guides
  const segments = computeSiblingDistanceGuides(
    state.artboards[0].nodes[0],
    state.artboards[0].nodes[1]
  );
  assert.ok(segments.length >= 1);
  assert.equal(segments[0].axis, 'vertical');
  assert.ok(segments[0].distancePx > 0);

  // 8. Disabled opacity contrast calculation & WCAG 1.4.3 exemption
  const disabledNode = {
    ...state.artboards[0].nodes[3],
    stateVariant: 'disabled' as const,
  };
  const evaluatedContrast = resolveNodeEffectiveContrast(disabledNode, state.tokens);
  assert.equal(evaluatedContrast.isDisabled, true);
  assert.ok(evaluatedContrast.effectiveFgHex !== evaluatedContrast.bgHex);

  const a11yWithDisabled = auditArtboardAccessibility(
    {
      ...state.artboards[0],
      nodes: [disabledNode],
    },
    state.tokens
  );
  assert.equal(a11yWithDisabled.failCount, 0);
  assert.match(a11yWithDisabled.issues[0].recommendation, /WCAG 1\.4\.3 exempt/);

  // 9. Exact Tailwind classes & Full Screen CSS / Token emitters
  const btnWithShadow = {
    ...state.artboards[0].nodes[3],
    padding: 16,
    radius: 12,
    shadow: 'md' as const,
  };
  const twClasses = getNodeTailwindClasses(btnWithShadow, state.tokens);
  assert.match(twClasses, /p-4/);
  assert.match(twClasses, /rounded-\[12px\]/);
  assert.match(twClasses, /shadow-md/);

  const artboardCss = emitArtboardHtmlCss(state.artboards[0], state.tokens);
  assert.match(artboardCss, /\.screen-ab_welcome/);
  assert.match(artboardCss, /max-width: 393px/);

  const artboardTokens = emitArtboardCssTokens(state.artboards[0], state.tokens);
  assert.match(artboardTokens, /--calque-color-surface/);

  // 10. Vector icon node & SVG asset slicing
  const iconNode = createNodeFromKit('icon', state.artboards[0]);
  assert.equal(iconNode.type, 'icon');
  const iconSvg = emitNodeSvg(iconNode, state.tokens);
  assert.match(iconSvg, /<svg xmlns=/);
  assert.match(iconSvg, /<polygon points=/);
});

test('Studio 5 V2 Parity: normalized presets/prefixes, override-safe Master sync/reset, individual cornerRadii, align/distribute/stack, and Smart Animate', () => {
  const base = createDefaultFrameState();
  // Legacy sizes & duplicate prefixes normalize cleanly on hydrate
  const legacyArtboards = [
    { ...base.artboards[0], name: '01 · Welcome', preset: 'mobile' as const, width: 390, height: 844 },
    { ...base.artboards[1], name: '06 · Overview', preset: 'tablet' as const, width: 834, height: 1194 },
    { ...base.artboards[2], name: '06 · Checkout', preset: 'desktop' as const, width: 1280, height: 720 },
  ];
  const normalized = normalizeSeededArtboards(legacyArtboards);
  assert.equal(normalized[0].width, 393);
  assert.equal(normalized[0].height, 852);
  assert.equal(normalized[1].width, 820);
  assert.equal(normalized[1].height, 1180);
  assert.equal(normalized[2].width, 1440);
  assert.equal(normalized[2].height, 900);
  assert.equal(normalized[2].name, '07 · Checkout');
  assert.equal(getNextArtboardPrefixNumber(normalized), '08');

  // Override-preserving Master sync + Reset Overrides
  const promoted = promoteNodeToMaster(base, 'ab_welcome', 'fn_1_cta', 'Primary CTA');
  assert.ok(promoted);
  const inst = createInstanceFromMaster(promoted.state, promoted.master.id, 'ab_home');
  assert.ok(inst);

  // Customize instance label
  const withCustomInstance = {
    ...inst.state,
    artboards: inst.state.artboards.map((ab) =>
      ab.id !== 'ab_home'
        ? ab
        : {
            ...ab,
            nodes: ab.nodes.map((n) =>
              n.id === inst.node.id
                ? { ...n, label: 'Custom Checkout CTA', instanceOverrides: ['label'] }
                : n
            ),
          }
    ),
  };
  const masterUpdated = {
    ...withCustomInstance.artboards[0].nodes.find((n) => n.id === 'fn_1_cta')!,
    fill: '#0f172a',
    cornerRadii: { tl: 16, tr: 16, br: 4, bl: 4 },
  };
  const synced = propagateMasterToInstances(withCustomInstance, promoted.master.id, masterUpdated);
  const syncedInst = synced.state.artboards[1].nodes.find((n) => n.id === inst.node.id);
  assert.ok(syncedInst);
  assert.equal(syncedInst.fill, '#0f172a');
  assert.deepEqual(syncedInst.cornerRadii, { tl: 16, tr: 16, br: 4, bl: 4 });
  assert.equal(syncedInst.label, 'Custom Checkout CTA');

  const twRadii = getNodeTailwindClasses(syncedInst, base.tokens);
  assert.match(twRadii, /rounded-tl-\[16px\]/);
  assert.match(twRadii, /rounded-br-\[4px\]/);

  const reset = resetInstanceOverrides(synced.state, 'ab_home', inst.node.id);
  const resetInst = reset.artboards[1].nodes.find((n) => n.id === inst.node.id);
  assert.equal(resetInst?.label, 'Continue to Workspace →');
  assert.deepEqual(resetInst?.instanceOverrides, []);

  // Align, distribute, group, layer stack & Smart Animate
  const targetAb = base.artboards[0];
  const ids = [targetAb.nodes[0].id, targetAb.nodes[1].id, targetAb.nodes[2].id];
  const aligned = alignArtboardNodes(targetAb, ids, 'left');
  assert.equal(aligned.nodes[1].x, aligned.nodes[0].x);

  const distributed = distributeArtboardNodes(aligned, ids, 'vertical');
  assert.ok(distributed.nodes[1].y > distributed.nodes[0].y);
  assert.ok(distributed.nodes[2].y > distributed.nodes[1].y);

  const grouped = groupArtboardNodes(distributed, ids);
  assert.ok(grouped.nodes[0].groupId);
  assert.equal(grouped.nodes[0].groupId, grouped.nodes[1].groupId);

  const stacked = moveLayerInStack(grouped, ids[0], ids[2]);
  assert.equal(stacked.nodes[2].id, ids[0]);
  const front = bringNodeToFront(stacked, ids[1]);
  assert.equal(front.nodes[front.nodes.length - 1].id, ids[1]);

  const morphedTarget = {
    ...base.artboards[1],
    nodes: [
      ...base.artboards[1].nodes,
      { ...base.artboards[0].nodes[3], x: 40, y: 520, width: 300 },
    ],
  };
  const smartMatches = computeSmartAnimateMatches(base.artboards[0], morphedTarget);
  assert.ok(smartMatches.length >= 1);
});

test('AI-Native Frame: sanitizeCustomFrameHtml strips scripts, handlers, and javascript URIs while keeping safe token-bound markup', () => {
  const dirty = `<div style="background:var(--frame-surface)" onclick="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)">Pay</a><img src=x onerror="evil()"/><span>$99</span></div>`;
  const clean = sanitizeCustomFrameHtml(dirty);
  assert.doesNotMatch(clean, /<script/i);
  assert.doesNotMatch(clean, /onclick=/i);
  assert.doesNotMatch(clean, /onerror=/i);
  assert.doesNotMatch(clean, /javascript:/i);
  assert.match(clean, /var\(--frame-surface\)/);
  assert.match(clean, /\$99/);
});

test('AI-Native Frame: interpolateFrameVariables, snapHexColorsToTokens, exportTokensToTailwindV4Theme, arrangeArtboardsGrid, and duplicateArtboardResponsivePair work accurately', () => {
  assert.equal(
    interpolateFrameVariables('Welcome, {{userName}} · {{seatCount}} seats ({{unknown}})', {
      userName: 'Maya',
      seatCount: 12,
    }),
    'Welcome, Maya · 12 seats ({{unknown}})'
  );

  const base = createDefaultFrameState();
  const withHardcoded = {
    ...base,
    artboards: base.artboards.map((ab, i) =>
      i === 0
        ? {
            ...ab,
            nodes: ab.nodes.map((n, j) => (j === 0 ? { ...n, fill: '#fefefe', textColor: '#050505' } : n)),
          }
        : ab
    ),
  };
  const snapped = snapHexColorsToTokens(withHardcoded);
  assert.ok(snapped.snappedCount >= 2);
  assert.equal(snapped.state.artboards[0].nodes[0].fill, '#ffffff');
  assert.equal(snapped.state.artboards[0].nodes[0].textColor, '#000000');

  const tw4 = exportTokensToTailwindV4Theme(base.tokens);
  assert.match(tw4, /@theme \{/);
  assert.match(tw4, /--color-frame-accent:/);

  const tidied = arrangeArtboardsGrid(base.artboards);
  assert.equal(tidied[0].x, 48);
  assert.equal(tidied[0].y, 40);

  const pair = duplicateArtboardResponsivePair(base.artboards[0], base.artboards);
  assert.equal(pair.preset, 'desktop');
  assert.match(pair.name, /\(Desktop\)$/);
  assert.equal(pair.nodes.length, base.artboards[0].nodes.length);
});

test('AI-Native Frame: applyFrameAiEditPatch and buildArtboardsFromGeminiPayload support custom_html widgets, >3 screens, and sanitized output', () => {
  const base = createDefaultFrameState();
  const patched = applyFrameAiEditPatch(
    base,
    {
      summary: 'Added bespoke KPI widget and Loading/Error state matrix',
      addNodes: [
        {
          type: 'custom_html',
          label: 'MRR Sparkline Card',
          height: 140,
          customHtml: '<div style="color:var(--frame-ink)">MRR $48k<script>bad()</script></div>',
        },
      ],
      addArtboards: [
        { name: 'Loading State', nodes: [{ type: 'custom_html', label: 'Skeleton' }] },
        { name: 'Empty State', nodes: [{ type: 'hero', label: 'No invoices yet' }] },
        { name: 'Error State', nodes: [{ type: 'toast', label: 'Payment declined' }] },
        { name: 'Recovery State', nodes: [{ type: 'button', label: 'Retry Charge', variant: 'primary' }] },
      ],
    },
    base.artboards[0].id
  );

  assert.equal(patched.delta.addedNodes, 1);
  assert.equal(patched.delta.addedArtboards, 4);
  const customNode = patched.state.artboards[0].nodes.find((n) => n.type === 'custom_html');
  assert.ok(customNode);
  assert.doesNotMatch(customNode.customHtml || '', /<script/i);
  assert.match(customNode.customHtml || '', /MRR \$48k/);

  const built = buildArtboardsFromGeminiPayload(
    [
      { name: 'S1', nodes: [{ type: 'button', label: 'Next', variant: 'primary' }] },
      { name: 'S2', nodes: [{ type: 'card', label: 'Mid' }] },
      { name: 'S3', nodes: [{ type: 'card', label: 'Loading' }] },
      { name: 'S4', nodes: [{ type: 'toast', label: 'Error' }] },
    ],
    [],
    'mobile'
  );
  assert.equal(built.artboards.length, 4);
});

test('Flora exhibition showcase preset and FRAME_TEXT_STYLE_PRESETS seed Figma-exact geometry', () => {
  assert.equal(FRAME_TEXT_STYLE_PRESETS.length, 6);
  const presetIds = FRAME_TEXT_STYLE_PRESETS.map((p) => p.id);
  assert.deepEqual(presetIds, ['display', 'h1', 'h2', 'body', 'caption', 'mono']);

  const flora = createFloraExhibitionFrameState();
  assert.equal(flora.pages?.length, 4);
  assert.equal(flora.artboards.length, 2);
  assert.equal(flora.artboards[0].preset, 'desktop');
  assert.equal(flora.artboards[0].width, 1440);
  assert.equal(flora.artboards[0].height, 990);
  assert.equal(flora.artboards[1].preset, 'mobile');
  assert.equal(flora.artboards[1].width, 393);
  assert.equal(flora.artboards[1].height, 852);

  const poppy = flora.artboards[0].nodes.find((n) => n.id === 'fl_poppy');
  assert.ok(poppy);
  assert.equal(poppy.rotation, -6);
  assert.equal(poppy.imageUrl, '/deck-media/poppy.webp');
  assert.equal(poppy.width, 720);
  assert.equal(poppy.height, 700);

  const butterfly = flora.artboards[0].nodes.find((n) => n.id === 'fl_butterfly');
  assert.ok(butterfly);
  assert.equal(butterfly.imageUrl, '/deck-media/swallowtail.webp');
  assert.equal(flora.showRulers, true);
  assert.ok(flora.edges.length >= 1);
});
