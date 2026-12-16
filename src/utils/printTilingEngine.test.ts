import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMultiPagePrintHtml, computePrintTilingLayout } from './printTilingEngine';

test('computePrintTilingLayout slices poster grid accurately with seam overlap', () => {
  const layout = computePrintTilingLayout(
    { minX: 100, minY: 50, width: 1000, height: 600 },
    { paperSize: 'A4', orientation: 'landscape', cols: 2, rows: 2, overlapMm: 10 }
  );

  assert.equal(layout.pageWidthMm, 297);
  assert.equal(layout.pageHeightMm, 210);
  assert.equal(layout.tiles.length, 4);
  assert.equal(layout.tiles[0].pageNumber, 1);
  assert.equal(layout.tiles[0].viewBoxX, 100);
  assert.equal(layout.tiles[3].row, 2);
  assert.equal(layout.tiles[3].col, 2);
  assert.ok(layout.tiles[0].viewBoxW > 500, 'Should include seam overlap padding beyond exact half width');
  assert.ok(layout.tiles[1].viewBoxX < 600, 'Second column should overlap left into first column');
});

test('buildMultiPagePrintHtml renders safe multi-page @page CSS and tile SVG slices', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500"><rect x="10" y="10" width="100" height="60" fill="#fff"/></svg>`;
  const html = buildMultiPagePrintHtml({
    title: 'Q4 <Architecture> Plan',
    svgMarkup: svg,
    config: { paperSize: 'Letter', orientation: 'portrait', cols: 3, rows: 2, showCropMarks: true },
  });

  assert.ok(html.includes('size: Letter portrait'));
  assert.ok(html.includes('Q4 &lt;Architecture&gt; Plan'));
  assert.ok(html.includes('data-tile-page="1"'));
  assert.ok(html.includes('data-tile-page="6"'));
  assert.ok(html.includes('crop-tl'));
});
