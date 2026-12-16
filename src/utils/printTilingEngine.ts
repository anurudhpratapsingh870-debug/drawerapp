export type PrintPaperSize = 'A4' | 'Letter';
export type PrintOrientation = 'landscape' | 'portrait';

export interface PrintTilingConfig {
  paperSize: PrintPaperSize;
  orientation: PrintOrientation;
  cols: number;
  rows: number;
  overlapMm?: number;
  showCropMarks?: boolean;
}

export interface PrintTileSlice {
  index: number;
  pageNumber: number;
  totalPages: number;
  row: number;
  col: number;
  viewBoxX: number;
  viewBoxY: number;
  viewBoxW: number;
  viewBoxH: number;
}

export interface PrintTilingLayout {
  paperSize: PrintPaperSize;
  orientation: PrintOrientation;
  pageWidthMm: number;
  pageHeightMm: number;
  cols: number;
  rows: number;
  overlapMm: number;
  tiles: PrintTileSlice[];
}

export function getPaperDimensionsMm(
  paperSize: PrintPaperSize,
  orientation: PrintOrientation
): { widthMm: number; heightMm: number } {
  const base = paperSize === 'Letter' ? { w: 215.9, h: 279.4 } : { w: 210, h: 297 };
  return orientation === 'landscape'
    ? { widthMm: base.h, heightMm: base.w }
    : { widthMm: base.w, heightMm: base.h };
}

/**
 * Slices a vector SVG viewBox into a cols × rows poster print tiling matrix with overlap.
 */
export function computePrintTilingLayout(
  sourceBounds: { minX?: number; minY?: number; width: number; height: number },
  config: PrintTilingConfig
): PrintTilingLayout {
  const cols = Math.max(1, Math.min(8, Math.round(config.cols || 2)));
  const rows = Math.max(1, Math.min(8, Math.round(config.rows || 2)));
  const overlapMm = Math.max(0, Math.min(25, config.overlapMm ?? 8));
  const { widthMm, heightMm } = getPaperDimensionsMm(config.paperSize, config.orientation);

  const minX = Number(sourceBounds.minX) || 0;
  const minY = Number(sourceBounds.minY) || 0;
  const totalW = Math.max(100, Number(sourceBounds.width) || 960);
  const totalH = Math.max(100, Number(sourceBounds.height) || 640);

  const printableRatioW = Math.max(0.02, Math.min(0.25, overlapMm / Math.max(100, widthMm)));
  const printableRatioH = Math.max(0.02, Math.min(0.25, overlapMm / Math.max(100, heightMm)));

  const baseStepW = totalW / cols;
  const baseStepH = totalH / rows;
  const padW = cols > 1 ? baseStepW * printableRatioW : 0;
  const padH = rows > 1 ? baseStepH * printableRatioH : 0;

  const tiles: PrintTileSlice[] = [];
  const totalPages = cols * rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const vx = minX + c * baseStepW - (c > 0 ? padW : 0);
      const vy = minY + r * baseStepH - (r > 0 ? padH : 0);
      const vw = baseStepW + (c > 0 ? padW : 0) + (c < cols - 1 ? padW : 0);
      const vh = baseStepH + (r > 0 ? padH : 0) + (r < rows - 1 ? padH : 0);

      tiles.push({
        index: idx,
        pageNumber: idx + 1,
        totalPages,
        row: r + 1,
        col: c + 1,
        viewBoxX: Number(vx.toFixed(2)),
        viewBoxY: Number(vy.toFixed(2)),
        viewBoxW: Number(vw.toFixed(2)),
        viewBoxH: Number(vh.toFixed(2)),
      });
    }
  }

  return {
    paperSize: config.paperSize,
    orientation: config.orientation,
    pageWidthMm: widthMm,
    pageHeightMm: heightMm,
    cols,
    rows,
    overlapMm,
    tiles,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractSvgInnerAndViewBox(svgMarkup: string): {
  minX: number;
  minY: number;
  width: number;
  height: number;
  innerContent: string;
} {
  const vbMatch = svgMarkup.match(/viewBox="([^"]+)"/i);
  let minX = 0;
  let minY = 0;
  let width = 960;
  let height = 640;

  if (vbMatch) {
    const parts = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
      [minX, minY, width, height] = parts;
    }
  } else {
    const wMatch = svgMarkup.match(/\bwidth="([\d.]+)"/i);
    const hMatch = svgMarkup.match(/\bheight="([\d.]+)"/i);
    if (wMatch) width = Number(wMatch[1]) || width;
    if (hMatch) height = Number(hMatch[1]) || height;
  }

  const openEnd = svgMarkup.indexOf('>');
  const closeStart = svgMarkup.lastIndexOf('</svg>');
  const innerContent =
    openEnd !== -1 && closeStart > openEnd ? svgMarkup.slice(openEnd + 1, closeStart) : svgMarkup;

  return { minX, minY, width, height, innerContent };
}

/**
 * Generates a self-contained multi-page HTML poster print layout with CSS @page rules,
 * crop alignment guides, and slice headers.
 */
export function buildMultiPagePrintHtml(params: {
  title: string;
  svgMarkup: string;
  config: PrintTilingConfig;
  backgroundColor?: string;
}): string {
  const { title, svgMarkup, config, backgroundColor = '#ffffff' } = params;
  const parsed = extractSvgInnerAndViewBox(svgMarkup);
  const layout = computePrintTilingLayout(parsed, config);
  const showCrops = config.showCropMarks !== false;

  const pagesHtml = layout.tiles
    .map((tile) => {
      const cropMarksHtml = showCrops
        ? `
          <div class="crop crop-tl"></div>
          <div class="crop crop-tr"></div>
          <div class="crop crop-bl"></div>
          <div class="crop crop-br"></div>`
        : '';
      return `
    <section class="print-tile-page" data-tile-page="${tile.pageNumber}">
      <header class="tile-header">
        <span>${escapeHtml(title || 'Velum Board')}</span>
        <span>Tile R${tile.row} · C${tile.col} (Page ${tile.pageNumber} of ${tile.totalPages})</span>
      </header>
      <div class="tile-viewport" style="background:${escapeHtml(backgroundColor)};">
        ${cropMarksHtml}
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="${tile.viewBoxX} ${tile.viewBoxY} ${tile.viewBoxW} ${tile.viewBoxH}" preserveAspectRatio="xMidYMid meet" width="100%" height="100%">
          ${parsed.innerContent}
        </svg>
      </div>
      <footer class="tile-footer">
        <span>${layout.paperSize} ${layout.orientation} · ${layout.cols}×${layout.rows} poster grid · ${layout.overlapMm}mm seam overlap</span>
      </footer>
    </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — Multi-Page Print Tiling (${layout.cols}×${layout.rows})</title>
  <style>
    @page {
      size: ${layout.paperSize} ${layout.orientation};
      margin: 10mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      background: #f1f5f9;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      color: #0f172a;
    }
    .print-tile-page {
      width: ${layout.pageWidthMm - 20}mm;
      height: ${layout.pageHeightMm - 20}mm;
      margin: 0 auto 18px auto;
      padding: 6mm;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      display: flex;
      flex-direction: column;
      gap: 4mm;
      page-break-after: always;
      break-after: page;
    }
    .print-tile-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .tile-header, .tile-footer {
      display: flex;
      justify-content: space-between;
      font-size: 9.5pt;
      color: #475569;
      flex-shrink: 0;
    }
    .tile-viewport {
      position: relative;
      flex: 1;
      min-height: 0;
      border: 1px dashed #94a3b8;
      overflow: hidden;
    }
    .crop {
      position: absolute;
      width: 10px;
      height: 10px;
      border-color: #0f172a;
      pointer-events: none;
      z-index: 2;
    }
    .crop-tl { top: 0; left: 0; border-top: 1.5px solid #0f172a; border-left: 1.5px solid #0f172a; }
    .crop-tr { top: 0; right: 0; border-top: 1.5px solid #0f172a; border-right: 1.5px solid #0f172a; }
    .crop-bl { bottom: 0; left: 0; border-bottom: 1.5px solid #0f172a; border-left: 1.5px solid #0f172a; }
    .crop-br { bottom: 0; right: 0; border-bottom: 1.5px solid #0f172a; border-right: 1.5px solid #0f172a; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .print-tile-page { margin: 0; border: none; width: 100%; height: 100%; }
    }
  </style>
</head>
<body>
${pagesHtml}
</body>
</html>`;
}
