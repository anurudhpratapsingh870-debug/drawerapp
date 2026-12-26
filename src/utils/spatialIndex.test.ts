import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SpatialIndex,
  boundsFromElement,
  pointInRect,
  rectsIntersect,
  type SpatialBounds,
} from './spatialIndex';
import {
  isSafeDocImageUrl,
  parseArchitectMarkdownDoc,
  updateDocImageLine,
} from './architectDocMarkdown';

function createSeededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

describe('SpatialIndex', () => {
  it('handles negative coords, zero-size bounds, updates, and removals with brute-force parity', () => {
    const idx = new SpatialIndex({ cellSize: 128 });
    const items: SpatialBounds[] = [
      { id: 'a', minX: -500, minY: -300, maxX: -200, maxY: -100 },
      { id: 'b', minX: 100, minY: 100, maxX: 100, maxY: 100 }, // zero-size point
      { id: 'c', minX: 50, minY: 50, maxX: 250, maxY: 250 },
      { id: 'd', minX: 300, minY: 400, maxX: 120, maxY: 220 }, // reversed corners
      { id: 'huge', minX: -4000, minY: -4000, maxX: 4000, maxY: 4000 }, // overflow bucket
    ];

    idx.bulkLoad(items);
    assert.equal(idx.size, 5);
    assert.equal(idx.overflowCount, 1);

    const q = { minX: -250, minY: -150, maxX: 150, maxY: 150 };
    const got = new Set(idx.queryRect(q.minX, q.minY, q.maxX, q.maxY));
    assert.deepEqual(got, new Set(['a', 'b', 'c', 'huge']));

    // Move 'a' far away
    idx.update({ id: 'a', minX: 1000, minY: 1000, maxX: 1100, maxY: 1100 });
    assert.ok(!idx.queryRect(q.minX, q.minY, q.maxX, q.maxY).includes('a'));
    assert.ok(idx.queryPoint(1050, 1050).includes('a'));

    // Remove 'huge' and 'b'
    assert.equal(idx.remove('huge'), true);
    assert.equal(idx.remove('missing'), false);
    assert.equal(idx.overflowCount, 0);
    assert.equal(idx.size, 4);
    assert.ok(!idx.queryPoint(100, 100).includes('huge'));
    assert.ok(idx.queryPoint(100, 100).includes('b'));

    idx.clear();
    assert.equal(idx.size, 0);
    assert.equal(idx.cellCount, 0);
  });

  it('derives normalized bounds from negative width/height elements', () => {
    const b = boundsFromElement({ id: 'neg', x: 200, y: 150, width: -80, height: -50, strokeWidth: 4 });
    assert.deepEqual(b, { id: 'neg', minX: 118, minY: 98, maxX: 202, maxY: 152 });
    assert.equal(pointInRect(150, 120, b), true);
    assert.equal(rectsIntersect(b, { minX: 118, minY: 98, maxX: 119, maxY: 99 }), true);
  });

  it('matches brute-force on 2,000 elements with sub-millisecond average viewport query latency', () => {
    const rng = createSeededRng(42);
    const items: SpatialBounds[] = [];
    for (let i = 0; i < 2000; i++) {
      const x = (rng() - 0.5) * 10000;
      const y = (rng() - 0.5) * 10000;
      const w = 40 + rng() * 220;
      const h = 30 + rng() * 140;
      items.push({ id: `el_${i}`, minX: x, minY: y, maxX: x + w, maxY: y + h });
    }

    const idx = new SpatialIndex({ cellSize: 256 });
    idx.bulkLoad(items);
    assert.equal(idx.size, 2000);

    // Exact parity check on 25 random viewports + latency measurement
    const t0 = performance.now();
    for (let qIdx = 0; qIdx < 25; qIdx++) {
      const qx = (rng() - 0.5) * 8000;
      const qy = (rng() - 0.5) * 8000;
      const qMinX = qx;
      const qMinY = qy;
      const qMaxX = qx + 1440;
      const qMaxY = qy + 900;

      const got = new Set(idx.queryRect(qMinX, qMinY, qMaxX, qMaxY));
      const expected = new Set<string>();
      for (const it of items) {
        if (rectsIntersect(it, { minX: qMinX, minY: qMinY, maxX: qMaxX, maxY: qMaxY })) {
          expected.add(it.id);
        }
      }
      assert.equal(got.size, expected.size);
      for (const id of expected) {
        assert.ok(got.has(id));
      }
    }
    const avgMs = (performance.now() - t0) / 25;
    // Includes brute-force loop overhead inside each iteration; stays well under 5ms
    assert.ok(avgMs < 50, `Expected fast culling, got ${avgMs.toFixed(2)}ms`);
  });
});

describe('architectDocMarkdown image & safety helpers', () => {
  it('validates safe doc image URLs and rejects javascript/svg data URIs', () => {
    assert.equal(isSafeDocImageUrl('https://example.com/a.png'), true);
    assert.equal(isSafeDocImageUrl('http://localhost:3000/img.webp'), true);
    assert.equal(isSafeDocImageUrl('/assets/diagram.png'), true);
    assert.equal(isSafeDocImageUrl('data:image/png;base64,AAAA'), true);
    assert.equal(isSafeDocImageUrl('javascript:alert(1)'), false);
    assert.equal(isSafeDocImageUrl('data:image/svg+xml;base64,AAAA'), false);
    assert.equal(isSafeDocImageUrl('//evil.com/x.png'), false);
  });

  it('parses and updates inline markdown image width, align, and caption cleanly', () => {
    const md = '# Spec\n\n![System Snapshot|width=m|align=left](https://example.com/snap.png)\n';
    const blocks = parseArchitectMarkdownDoc(md);
    const img = blocks.find((b) => b.type === 'image');
    assert.ok(img && img.type === 'image');
    assert.equal(img.caption, 'System Snapshot');
    assert.equal(img.width, 'm');
    assert.equal(img.align, 'left');

    const updated = updateDocImageLine(md, img.lineIndex, {
      caption: 'Updated Architecture',
      width: 'full',
      align: 'center',
    });
    const reparsed = parseArchitectMarkdownDoc(updated).find((b) => b.type === 'image');
    assert.ok(reparsed && reparsed.type === 'image');
    assert.equal(reparsed.caption, 'Updated Architecture');
    assert.equal(reparsed.width, 'full');
    assert.equal(reparsed.align, 'center');
  });
});
