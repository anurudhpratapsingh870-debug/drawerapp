import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_SCHEMA_ICONS } from '../../packages/icons/src/manifest';
import { BUILTIN_ICON_CATALOG, searchIcons } from './iconCatalogEngine';
import { computeElkGraphLayout } from './elkLayoutEngine';

test('unified icon catalog has 180+ unique offline vectors with zero duplicate IDs', () => {
  assert.ok(
    BUILTIN_SCHEMA_ICONS.length >= 180,
    `Expected >= 180 icons, found ${BUILTIN_SCHEMA_ICONS.length}`
  );
  const seen = new Set<string>();
  for (const icon of BUILTIN_SCHEMA_ICONS) {
    assert.ok(!seen.has(icon.id), `Duplicate icon id detected: ${icon.id}`);
    seen.add(icon.id);
    assert.ok(!/<script/i.test(icon.bodySvg), `Unsafe SVG in icon ${icon.id}`);
  }
  assert.equal(BUILTIN_ICON_CATALOG.length, BUILTIN_SCHEMA_ICONS.length);
  const found = searchIcons('eks', 'aws');
  assert.ok(found.builtin.some((i) => i.id === 'aws-eks'));
});

test('computeElkGraphLayout produces zero overlapping nodes on a 30-node architecture graph', async () => {
  const nodes = Array.from({ length: 30 }, (_, i) => ({
    id: `svc_${i}`,
    width: 160,
    height: 72,
  }));
  const edges = [];
  for (let i = 0; i < 29; i++) {
    edges.push({ id: `e_${i}`, source: `svc_${i}`, target: `svc_${i + 1}` });
  }
  const { positions, engine } = await computeElkGraphLayout(nodes, edges, { direction: 'RIGHT' });
  assert.equal(positions.size, 30);
  assert.equal(engine, 'elk-layered');

  for (let i = 0; i < nodes.length; i++) {
    const a = positions.get(nodes[i].id)!;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = positions.get(nodes[j].id)!;
      const overlaps =
        a.x < b.x + nodes[j].width &&
        a.x + nodes[i].width > b.x &&
        a.y < b.y + nodes[j].height &&
        a.y + nodes[i].height > b.y;
      assert.equal(overlaps, false, `Nodes ${nodes[i].id} and ${nodes[j].id} overlap`);
    }
  }
});
