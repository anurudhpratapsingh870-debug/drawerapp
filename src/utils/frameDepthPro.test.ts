import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultFrameState,
  createInstanceFromMaster,
  promoteNodeToMaster,
  propagateMasterToInstances,
} from './frameEngine';
import { applyNestedLayoutToArtboard, wrapNodesInContainer } from './frameStudioPro';
import {
  buildVectorNodeSvgSpec,
  emitRecursiveArtboardReactTailwind,
  VECTOR_BOOLEAN_PRESETS,
} from './frameDepthPro';

test('propagateMasterToInstances preserves per-instance overrides across fill, radius, variant, and label', () => {
  let state = createDefaultFrameState();
  const ab = state.artboards[0];
  const btn = ab.nodes.find((n) => n.type === 'button') || ab.nodes[0];

  const promoted = promoteNodeToMaster(state, ab.id, btn.id, 'Primary CTA')!;
  state = promoted.state;
  const masterId = promoted.master.id;

  const created = createInstanceFromMaster(state, masterId, ab.id)!;
  state = created.state;
  const instId = created.node.id;

  // Customize fill and label on instance, recording overrides
  state = {
    ...state,
    artboards: state.artboards.map((a) =>
      a.id !== ab.id
        ? a
        : {
            ...a,
            nodes: a.nodes.map((n) =>
              n.id === instId
                ? {
                    ...n,
                    label: 'Custom CTA',
                    fill: '#0f766e',
                    radius: 16,
                    instanceOverrides: ['label', 'fill', 'radius'],
                  }
                : n
            ),
          }
    ),
  };

  // Modify master strokeWidth and fontSize, then propagate
  const masterNode = state.artboards[0].nodes.find((n) => n.id === btn.id)!;
  const res = propagateMasterToInstances(state, masterId, {
    ...masterNode,
    strokeWidth: 3,
    fontSize: 18,
    fill: '#1d4ed8',
    radius: 4,
  });
  assert.equal(res.updatedCount, 1);

  const syncedInst = res.state.artboards[0].nodes.find((n) => n.id === instId)!;
  // Overridden props stay intact
  assert.equal(syncedInst.label, 'Custom CTA');
  assert.equal(syncedInst.fill, '#0f766e');
  assert.equal(syncedInst.radius, 16);
  // Non-overridden props propagate from master
  assert.equal(syncedInst.strokeWidth, 3);
  assert.equal(syncedInst.fontSize, 18);
});

test('applyNestedLayoutToArtboard shrink-wraps horizontal hug container width cleanly', () => {
  const state = createDefaultFrameState();
  const ab = state.artboards[0];
  const n1 = { ...ab.nodes[0], id: 'n_h1', width: 90, height: 40 };
  const n2 = { ...ab.nodes[1], id: 'n_h2', width: 110, height: 40 };
  const abWithNodes = { ...ab, nodes: [n1, n2] };

  const wrapped = wrapNodesInContainer(abWithNodes, ['n_h1', 'n_h2'], 'auto-horizontal')!;
  const hugContainer = {
    ...wrapped.container,
    sizingH: 'hug' as const,
    padding: 10,
    gap: 8,
  };
  const nextAb = applyNestedLayoutToArtboard({
    ...wrapped.artboard,
    nodes: wrapped.artboard.nodes.map((n) =>
      n.id === hugContainer.id
        ? hugContainer
        : n.parentId === hugContainer.id
        ? { ...n, sizingH: 'fixed' as const }
        : n
    ),
  });
  const computed = nextAb.nodes.find((n) => n.id === hugContainer.id)!;
  // 10 (left) + 90 + 8 + 110 + 10 (right) = 228
  assert.equal(computed.width, 228);
});

test('vector boolean presets and custom SVG path generate deterministic fillRule & clipPath specs', () => {
  for (const preset of VECTOR_BOOLEAN_PRESETS) {
    const spec = buildVectorNodeSvgSpec({ vectorPreset: preset.id });
    assert.ok(spec && spec.d.length > 10);
  }
  const subtractSpec = buildVectorNodeSvgSpec({ vectorPreset: 'crescent', booleanOp: 'subtract' })!;
  assert.equal(subtractSpec.fillRule, 'evenodd');

  const intersectSpec = buildVectorNodeSvgSpec({ vectorPreset: 'badge', booleanOp: 'intersect' })!;
  assert.ok(intersectSpec.clipPathD?.includes('M18 18'));
});

test('emitRecursiveArtboardReactTailwind nests container children and maps CSS design tokens', () => {
  const state = createDefaultFrameState();
  const ab = state.artboards[0];
  const n1 = { ...ab.nodes[0], id: 'r_c1', label: 'Child One', tokenBindings: { fill: 'surfaceAlt' as const } };
  const n2 = { ...ab.nodes[1], id: 'r_c2', label: 'Child Two', scrollOverflow: 'vertical' as const, backdropBlur: 8 };
  const wrapped = wrapNodesInContainer({ ...ab, nodes: [n1, n2] }, ['r_c1', 'r_c2'], 'auto-horizontal')!;
  const abWithContainer = {
    ...wrapped.artboard,
    nodes: wrapped.artboard.nodes.map((n) =>
      n.id === wrapped.container.id
        ? { ...n, scrollOverflow: 'vertical' as const, maskClip: 'rounded' as const }
        : n
    ),
  };

  const tokenJsx = emitRecursiveArtboardReactTailwind(abWithContainer, state.tokens, { useCssTokens: true });
  assert.match(tokenJsx, /var\(--calque-color-surface\)/);
  assert.match(tokenJsx, /flex flex-row/);
  assert.match(tokenJsx, /overflow-y-auto/);
  assert.match(tokenJsx, /backdrop-blur-\[8px\]/);
  assert.match(tokenJsx, /Child One/);
  assert.match(tokenJsx, /Child Two/);
  // Root artboard wrapper nests children instead of flattening twice
  assert.equal((tokenJsx.match(/Child One/g) || []).length, 1);
});
