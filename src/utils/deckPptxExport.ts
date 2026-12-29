import { getSlideBgColor, type DeckCanvasElement } from './deckCanvas';
import type { DeckSlide } from './deckEngine';

const emu = (px: number) => Math.round(px * 9525);
const presets: Record<string, string> = {
  rounded: 'roundRect', circle: 'ellipse', triangle: 'triangle', diamond: 'diamond',
  star: 'star5', pill: 'roundRect', line: 'line', arrow: 'rightArrow', bubble: 'wedgeRoundRectCallout',
};

function rgb(value?: string) {
  return value?.match(/^#([a-f0-9]{6})$/i)?.[1];
}

function paint(value?: string, opacity = 100) {
  const hex = rgb(value);
  return hex
    ? `<a:solidFill><a:srgbClr val="${hex}"><a:alpha val="${Math.round(opacity * 1000)}"/></a:srgbClr></a:solidFill>`
    : '<a:noFill/>';
}

// PowerPoint uses EMUs and hundredths of a point. All coordinates are Deck pixels at 96 dpi.
// Embedded raster data only. Remote assets aren't fetched. Gradients use their base fill,
// charts become editable data cells, and live objects and motion aren't reproduced.
export function exportCanvasSlide(
  slide: DeckSlide, page: number, files: Record<string, Uint8Array>, escape: (text: string) => string,
) {
  const relationships: string[] = [];
  const shapes: string[] = [];
  function draw(el: DeckCanvasElement) {
    const id = shapes.length + 2;
    const name = escape(el.name || el.kind + ' ' + id);
    const transform = `<a:xfrm rot="${Math.round((el.rotation ?? 0) * 60000)}"><a:off x="${emu(el.x)}" y="${emu(el.y)}"/><a:ext cx="${emu(el.width)}" cy="${emu(el.height)}"/></a:xfrm>`;
    if (el.kind === 'image') {
      const match = /^data:image\/(png|jpe?g|gif|webp);base64,/i.exec(el.src || '');
      if (match && el.src) {
        const ext = match[1].toLowerCase().replace(/^jpg$/, 'jpeg');
        const file = `slide${page}-image${id}.${ext}`;
        files['ppt/media/' + file] = Uint8Array.from(atob(el.src.slice(match[0].length)), c => c.charCodeAt(0));
        relationships.push(`<Relationship Id="img${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${file}"/>`);
        shapes.push(`<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}" descr="${escape(el.alt || '')}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
          <p:blipFill><a:blip r:embed="img${id}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
          <p:spPr>${transform}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`);
        return;
      }
    }
    const chart = el.chartData;
    const table = el.tableData;
    const rows = table ? [table.headers, ...table.rows] : chart ? [
      [chart.unit || '', ...chart.seriesNames], ...chart.rows.map(row => [row.label, ...row.values.map(String)]),
    ] : null;
    if (rows) {
      const cols = rows.reduce((n, row) => Math.max(n, row.length), 1);
      const width = el.width / cols;
      const height = el.height / rows.length;
      rows.forEach((row, y) => row.forEach((text, x) => draw({
        ...el, kind: 'shape', shapeType: 'rect', name: `Cell ${y + 1}, ${x + 1}`,
        tableData: undefined, chartData: undefined, label: text, text, width, height,
        x: el.x + width * x, y: el.y + height * y, fontWeight: y ? 400 : 700, align: 'center',
      })));
      return;
    }

    const text = el.text || el.label || el.qrValue || el.alt || el.iconName || el.portalSceneId || '';
    const align = el.align === 'right' ? 'r' : el.align === 'center' ? 'ctr' : 'l';
    const paragraphs = text.split(/\r?\n/).map(line =>
      `<a:p><a:pPr algn="${align}"/><a:r><a:rPr sz="${Math.round((el.fontSize || 16) * 75)}" b="${(el.fontWeight || 400) >= 600 ? 1 : 0}" i="${el.italic ? 1 : 0}" u="${el.underline ? 'sng' : 'none'}">${paint(el.color || '#181a1f', el.opacity)}<a:latin typeface="${escape(el.fontFamily || 'DM Sans')}"/></a:rPr><a:t>${escape(line)}</a:t></a:r></a:p>`
    ).join('');
    const preset = presets[el.shapeType || ''] || 'rect';
    const body = text ? `<p:txBody><a:bodyPr lIns="0" rIns="0" tIns="0" bIns="0" anchor="${el.kind === 'text' ? 't' : 'ctr'}"/><a:lstStyle/>${paragraphs}</p:txBody>` : '';
    shapes.push(`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="${el.kind === 'text' ? 1 : 0}"/><p:nvPr/></p:nvSpPr>
      <p:spPr>${transform}<a:prstGeom prst="${preset}"><a:avLst/></a:prstGeom>${paint(el.fill, el.opacity)}
      <a:ln w="${emu(el.strokeWidth || 0)}">${paint(el.strokeWidth ? el.stroke : undefined, el.opacity)}<a:prstDash val="${el.strokeDash === 'dashed' ? 'dash' : 'solid'}"/></a:ln></p:spPr>${body}</p:sp>`);
  }
  (slide.elements || []).filter(el => !el.hidden).sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)).forEach(draw);
  return { shapes, relationships: relationships.join(''), background: rgb(getSlideBgColor(slide)) };
}
