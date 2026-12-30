import type { DeckState } from './deckEngine';
import { getSlideBgColor, getSlideBgCss } from './deckCanvas';

export interface PrintPdfOptions {
  includeNotes?: boolean;
  showCropMarks?: boolean;
  bleedMm?: number;
  title?: string;
}

/**
 * Generates a vector, selectable-text, print-ready HTML document formatted with
 * `@page` landscape rules, optional crop marks & bleed, and optional speaker notes.
 * Opens cleanly in browser Print-to-PDF with zero flattened raster screenshots.
 */
export function buildVectorPrintPdfHtml(state: DeckState, opts: PrintPdfOptions = {}): string {
  const esc = (s: string) =>
    (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const title = esc(opts.title || state.brandKit?.footerText || 'Calque Deck');
  const bleed = opts.showCropMarks ? Math.max(0, opts.bleedMm ?? 3) : 0;
  const cw = state.canvasWidth || 1280;
  const ch = state.canvasHeight || 720;

  const pages = state.slides
    .filter((s) => !s.hidden)
    .map((sl, idx) => {
      const bg = getSlideBgCss(sl);
      const textColor = sl.surface === 'ink' ? '#f4f6fb' : '#181a1f';
      const elHtml = (sl.elements || [])
        .filter((e) => !e.hidden)
        .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
        .map((el) => {
          const base = `position:absolute;left:${(el.x / cw) * 100}%;top:${(el.y / ch) * 100}%;width:${(el.width / cw) * 100}%;height:${(el.height / ch) * 100}%;opacity:${(el.opacity ?? 100) / 100};`;
          if (el.kind === 'text') {
            return `<div style="${base}font-family:'${esc(el.fontFamily || 'DM Sans')}',sans-serif;font-size:${((el.fontSize || 24) / ch) * 100}cqh;font-weight:${el.fontWeight || 400};color:${esc(el.color || textColor)};text-align:${el.align || 'left'};line-height:${el.lineHeight ?? 1.2};white-space:pre-wrap;">${esc(el.text || '')}</div>`;
          }
          if (el.kind === 'shape') {
            return `<div style="${base}background:${esc(el.fill || '#e2e8f0')};border:${el.strokeWidth ?? 0}px solid ${esc(el.stroke || 'transparent')};border-radius:${el.borderRadius ?? 0}px;"></div>`;
          }
          if (el.kind === 'image' && el.src) {
            return `<img src="${esc(el.src)}" alt="${esc(el.alt || '')}" style="${base}object-fit:${el.objectFit || 'contain'};border-radius:${el.borderRadius ?? 0}px;" />`;
          }
          return '';
        })
        .join('\n');

      const cropMarks = opts.showCropMarks
        ? `<div class="crop-mark tl"></div><div class="crop-mark tr"></div><div class="crop-mark bl"></div><div class="crop-mark br"></div>`
        : '';
      const notesHtml =
        opts.includeNotes && sl.speakerNotes?.trim()
          ? `<div class="notes"><strong>Slide ${idx + 1} notes:</strong> ${esc(sl.speakerNotes)}</div>`
          : '';
      return `<section class="sheet" style="padding:${bleed}mm;">
        ${cropMarks}
        <div class="slide" style="background:${esc(bg)};background-color:${esc(getSlideBgColor(sl))};">
          ${elHtml}
        </div>
        ${notesHtml}
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${title} — Vector Print PDF</title>
<style>
  @page { size: landscape; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'DM Sans', system-ui, sans-serif; background: #1a1c22; }
  .sheet { position: relative; width: 100vw; height: 100vh; page-break-after: always; display: flex; flex-direction: column; justify-content: center; background: #fff; }
  .slide { position: relative; width: 100%; aspect-ratio: ${cw} / ${ch}; container-type: size; overflow: hidden; }
  .notes { padding: 10px 24px; font-size: 11pt; color: #334155; border-top: 1px solid #e2e8f0; background: #f8fafc; }
  .crop-mark { position: absolute; width: 6mm; height: 6mm; pointer-events: none; }
  .crop-mark.tl { top: 2mm; left: 2mm; border-top: 0.4pt solid #181a1f; border-left: 0.4pt solid #181a1f; }
  .crop-mark.tr { top: 2mm; right: 2mm; border-top: 0.4pt solid #181a1f; border-right: 0.4pt solid #181a1f; }
  .crop-mark.bl { bottom: 2mm; left: 2mm; border-bottom: 0.4pt solid #181a1f; border-left: 0.4pt solid #181a1f; }
  .crop-mark.br { bottom: 2mm; right: 2mm; border-bottom: 0.4pt solid #181a1f; border-right: 0.4pt solid #181a1f; }
  @media print { body { background: #fff; } }
</style>
</head>
<body>
${pages}
</body>
</html>`;
}
