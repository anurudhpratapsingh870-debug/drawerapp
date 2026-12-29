import test from 'node:test';
import assert from 'node:assert/strict';
import { executeFrameMcpTool, isFrameMcpTool } from './frameMcpActions.ts';
import { createFloraExhibitionFrameState } from './frameEngine.ts';

test('frameMcpActions executes all 6 Frame MCP tools against a real Frame scene', () => {
  for (const tool of [
    'frame_create_artboard',
    'frame_upsert_node',
    'frame_apply_text_style',
    'frame_wire_prototype',
    'frame_audit_a11y',
    'frame_export_code',
  ]) {
    assert.equal(isFrameMcpTool(tool), true);
  }

  let scene: Record<string, unknown> = {
    id: 'scene_flora',
    title: 'Exhibition website',
    appType: 'frame',
    elements: [],
    studioData: { frame: createFloraExhibitionFrameState() },
  };

  // 1. Create artboard
  const created = executeFrameMcpTool(scene, 'frame_create_artboard', {
    artboardId: 'ab_tablet_mcp',
    name: 'Tablet Showcase',
    preset: 'tablet',
    layoutMode: 'css-grid',
    gridColumns: 2,
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.mutated, true);
  assert.equal(created.result.artboardCount, 3);
  scene = created.updatedScene!;

  // 2. Upsert node with rotation, blendMode, imageUrl
  const upserted = executeFrameMcpTool(scene, 'frame_upsert_node', {
    artboardId: 'ab_tablet_mcp',
    nodeId: 'nd_mcp_hero',
    type: 'hero',
    label: 'Flora Botanical Hero',
    x: 40,
    y: 40,
    width: 480,
    height: 360,
    rotation: -6,
    blendMode: 'multiply',
    imageUrl: '/deck-media/poppy.webp',
  });
  assert.equal(upserted.ok, true);
  if (!upserted.ok) return;
  const node = upserted.result.node as Record<string, unknown>;
  assert.equal(node.rotation, -6);
  assert.equal(node.blendMode, 'multiply');
  assert.equal(node.imageUrl, '/deck-media/poppy.webp');
  scene = upserted.updatedScene!;

  // 3. Apply text style
  const styled = executeFrameMcpTool(scene, 'frame_apply_text_style', {
    artboardId: 'ab_tablet_mcp',
    nodeId: 'nd_mcp_hero',
    style: 'display',
  });
  assert.equal(styled.ok, true);
  if (!styled.ok) return;
  assert.equal((styled.result.node as Record<string, unknown>).fontFamily, 'Instrument Serif');
  scene = styled.updatedScene!;

  // 4. Wire prototype
  const wired = executeFrameMcpTool(scene, 'frame_wire_prototype', {
    sourceArtboardId: 'ab_tablet_mcp',
    sourceNodeId: 'nd_mcp_hero',
    targetArtboardId: 'ab_flora_mobile',
    trigger: 'click',
    transition: 'smart-morph',
  });
  assert.equal(wired.ok, true);
  if (!wired.ok) return;
  assert.equal((wired.result.edgeCount as number) >= 2, true);
  scene = wired.updatedScene!;

  // 5. Audit accessibility
  const audit = executeFrameMcpTool(scene, 'frame_audit_a11y', {
    artboardId: 'ab_tablet_mcp',
  });
  assert.equal(audit.ok, true);
  if (!audit.ok) return;
  assert.equal(audit.mutated, false);
  assert.equal(audit.result.artboardCount, 1);

  // 6. Export code across targets
  for (const target of ['tailwind', 'css', 'tokens', 'svg', 'design-md', 'swiftui', 'flutter']) {
    const exp = executeFrameMcpTool(scene, 'frame_export_code', {
      artboardId: 'ab_tablet_mcp',
      target,
    });
    assert.equal(exp.ok, true, `Export target ${target} failed`);
    if (exp.ok) {
      assert.ok(String(exp.result.code).length > 20, `Empty output for ${target}`);
    }
  }
});
