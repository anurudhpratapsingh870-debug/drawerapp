import test from 'node:test';
import assert from 'node:assert/strict';
import { RTreeIndex, CanvasSpatialIndex } from './spatialIndex';
import { createExcalidrawElement } from './excalidrawEngine';
import { ExcalidrawElement } from '../types/excalidraw';

test('RTreeIndex bulkLoad and search return exact intersecting entries', () => {
  const tree = new RTreeIndex<string>(8);
  const items = [];
  for (let i = 0; i < 120; i++) {
    const col = i % 12;
    const row = Math.floor(i / 12);
    const minX = col * 200;
    const minY = row * 150;
    items.push({
      id: `item_${i}`,
      zIndex: i,
      minX,
      minY,
      maxX: minX + 120,
      maxY: minY + 80,
      data: `val_${i}`,
    });
  }
  tree.bulkLoad(items);
  assert.equal(tree.size, 120);

  const query = { minX: 190, minY: 140, maxX: 430, maxY: 320 };
  const matches = tree.search(query);
  const expected = items.filter(
    (it) => it.maxX >= query.minX && it.minX <= query.maxX && it.maxY >= query.minY && it.minY <= query.maxY
  );
  assert.deepEqual(
    matches.map((m) => m.id).sort(),
    expected.map((e) => e.id).sort()
  );
});

test('RTreeIndex supports dynamic insert and remove with re-balancing', () => {
  const tree = new RTreeIndex<number>(4);
  for (let i = 0; i < 30; i++) {
    tree.insert({
      id: `n_${i}`,
      zIndex: i,
      minX: i * 50,
      minY: i * 30,
      maxX: i * 50 + 40,
      maxY: i * 30 + 20,
      data: i,
    });
  }
  assert.equal(tree.size, 30);

  assert.equal(tree.remove('n_5'), true);
  assert.equal(tree.remove('n_5'), false);
  assert.equal(tree.size, 29);

  const ptHits = tree.queryPoint({ x: 260, y: 155 }, 10);
  assert.equal(ptHits.some((h) => h.id === 'n_5'), false);

  const hit10 = tree.queryPoint({ x: 510, y: 310 }, 4);
  assert.equal(hit10.some((h) => h.id === 'n_10'), true);
});

test('CanvasSpatialIndex preserves z-order in viewport queries and reverses in top-down point queries', () => {
  const elements: ExcalidrawElement[] = [
    createExcalidrawElement({ id: 'bottom', type: 'rectangle', x: 100, y: 100, width: 140, height: 100 }),
    createExcalidrawElement({ id: 'top', type: 'sticky', x: 120, y: 120, width: 140, height: 100 }),
    createExcalidrawElement({ id: 'far', type: 'ellipse', x: 5000, y: 5000, width: 80, height: 80 }),
    createExcalidrawElement({ id: 'deleted', type: 'rectangle', x: 110, y: 110, width: 50, height: 50, isDeleted: true }),
  ];

  const spatial = new CanvasSpatialIndex();
  spatial.rebuild(elements);
  assert.equal(spatial.size, 3);

  const visible = spatial.queryViewport({ minX: 0, minY: 0, maxX: 600, maxY: 600 }, new Set(['far']));
  assert.deepEqual(
    visible.map((e) => e.id),
    ['bottom', 'top', 'far']
  );

  const topDown = spatial.queryPointTopDown({ x: 150, y: 150 }, 8);
  assert.deepEqual(
    topDown.map((e) => e.id),
    ['top', 'bottom']
  );
});
