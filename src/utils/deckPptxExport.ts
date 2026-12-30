import { strToU8 } from 'fflate';
import { getSlideBgColor, type DeckCanvasElement, type DeckRichTextSpan } from './deckCanvas';
import { resolveEffectiveSlide, type DeckChartData, type DeckSlide, type DeckState } from './deckEngine';

const emu = (px: number) => Math.round(px * 9525);
const presets: Record<string, string> = {
  rounded: 'roundRect',
  circle: 'ellipse',
  triangle: 'triangle',
  diamond: 'diamond',
  star: 'star5',
  pill: 'roundRect',
  line: 'line',
  arrow: 'rightArrow',
  bubble: 'wedgeRoundRectCallout',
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

function nextChartNumber(files: Record<string, Uint8Array>): number {
  let max = 0;
  for (const key of Object.keys(files)) {
    const m = /^ppt\/charts\/chart(\d+)\.xml$/i.exec(key);
    if (m) max = Math.max(max, Number(m[1]) || 0);
  }
  return max + 1;
}

function splitRichSpansIntoParagraphs(spans: DeckRichTextSpan[]): DeckRichTextSpan[][] {
  const paragraphs: DeckRichTextSpan[][] = [[]];
  for (const span of spans) {
    const parts = String(span.text || '').split(/\r?\n/);
    parts.forEach((part, idx) => {
      if (idx > 0) paragraphs.push([]);
      if (part.length > 0) {
        paragraphs[paragraphs.length - 1].push({ ...span, text: part });
      }
    });
  }
  return paragraphs;
}

function buildTextParagraphsXml(el: DeckCanvasElement, escape: (text: string) => string): string {
  const align = el.align === 'right' ? 'r' : el.align === 'center' ? 'ctr' : 'l';
  const baseFontFamily = escape(el.fontFamily || 'DM Sans');
  const baseSize = el.fontSize || 16;
  const baseBold = (el.fontWeight || 400) >= 600;

  if (el.kind === 'text' && el.richSpans && el.richSpans.length > 0) {
    const paragraphs = splitRichSpansIntoParagraphs(el.richSpans);
    return paragraphs
      .map((runs) => {
        const runXml =
          runs.length > 0
            ? runs
                .map((r) => {
                  const sz = Math.round((r.fontSize || baseSize) * 75);
                  const b = r.bold !== undefined ? (r.bold ? 1 : 0) : baseBold ? 1 : 0;
                  const i = r.italic !== undefined ? (r.italic ? 1 : 0) : el.italic ? 1 : 0;
                  const u = r.underline !== undefined ? (r.underline ? 'sng' : 'none') : el.underline ? 'sng' : 'none';
                  const strike = r.strikethrough ?? el.strikethrough ? ' strike="sngStrike"' : '';
                  const color = r.color || el.color || '#181a1f';
                  return `<a:r><a:rPr sz="${sz}" b="${b}" i="${i}" u="${u}"${strike}>${paint(color, el.opacity)}<a:latin typeface="${baseFontFamily}"/></a:rPr><a:t>${escape(r.text)}</a:t></a:r>`;
                })
                .join('')
            : `<a:endParaRPr sz="${Math.round(baseSize * 75)}"/>`;
        return `<a:p><a:pPr algn="${align}"/>${runXml}</a:p>`;
      })
      .join('');
  }

  const text = el.text || el.label || el.qrValue || el.alt || el.iconName || el.portalSceneId || '';
  return text
    .split(/\r?\n/)
    .map(
      (line) =>
        `<a:p><a:pPr algn="${align}"/><a:r><a:rPr sz="${Math.round(baseSize * 75)}" b="${baseBold ? 1 : 0}" i="${el.italic ? 1 : 0}" u="${el.underline ? 'sng' : 'none'}"${el.strikethrough ? ' strike="sngStrike"' : ''}>${paint(el.color || '#181a1f', el.opacity)}<a:latin typeface="${baseFontFamily}"/></a:rPr><a:t>${escape(line)}</a:t></a:r></a:p>`
    )
    .join('');
}

function buildNativeTableGraphicFrame(
  el: DeckCanvasElement,
  id: number,
  name: string,
  escape: (text: string) => string
): string {
  const table = el.tableData!;
  const headers = table.headers || [];
  const bodyRows = table.rows || [];
  const allRows = headers.length > 0 ? [headers, ...bodyRows] : bodyRows;
  const colCount = Math.max(1, headers.length, ...bodyRows.map((r) => r.length));
  const rowCount = Math.max(1, allRows.length);

  const rawWidths =
    el.tableColWidths && el.tableColWidths.length === colCount
      ? el.tableColWidths.map((w) => (Number.isFinite(w) && w > 0 ? w : 1))
      : new Array<number>(colCount).fill(1);
  const widthSum = rawWidths.reduce((s, w) => s + w, 0) || colCount;
  const totalEmuW = Math.max(emu(40), emu(el.width));
  const colWidthsEmu = rawWidths.map((w) => Math.max(emu(20), Math.round((w / widthSum) * totalEmuW)));
  const rowHeightEmu = Math.max(emu(24), Math.round(emu(el.height) / rowCount));

  const styles = el.tableCellStyles || {};
  const borderPreset = el.tableBorderPreset || 'all';
  const borderHex = rgb(el.tableBorderColor || el.stroke) || 'E2E4E8';
  const borderLine = `<a:solidFill><a:srgbClr val="${borderHex}"/></a:solidFill>`;

  // Track covered cells from colSpan / rowSpan
  const hMergedCells = new Set<string>();
  const vMergedCells = new Set<string>();

  for (let r = 0; r < allRows.length; r++) {
    for (let c = 0; c < colCount; c++) {
      const styleKey = r === 0 && headers.length > 0 ? `h:${c}` : `${headers.length > 0 ? r - 1 : r}:${c}`;
      const st = styles[styleKey];
      const cs = r === 0 && el.tableMergeHeader && c === 0 ? colCount : Math.max(1, st?.colSpan || 1);
      const rs = Math.max(1, st?.rowSpan || 1);
      if (cs > 1 || rs > 1) {
        for (let rr = r; rr < Math.min(allRows.length, r + rs); rr++) {
          for (let cc = c; cc < Math.min(colCount, c + cs); cc++) {
            if (rr === r && cc === c) continue;
            if (cc > c) hMergedCells.add(`${rr}:${cc}`);
            if (rr > r) vMergedCells.add(`${rr}:${cc}`);
          }
        }
      }
    }
  }

  const rowsXml = allRows
    .map((row, rIdx) => {
      const isHeader = headers.length > 0 && rIdx === 0;
      const bodyIdx = headers.length > 0 ? rIdx - 1 : rIdx;
      const cellsXml = Array.from({ length: colCount }, (_, cIdx) => {
        const cellText = row[cIdx] ?? '';
        const styleKey = isHeader ? `h:${cIdx}` : `${bodyIdx}:${cIdx}`;
        const st = styles[styleKey];
        const colSpan = isHeader && el.tableMergeHeader && cIdx === 0 ? colCount : st?.colSpan;
        const rowSpan = st?.rowSpan;
        const isHMerge = hMergedCells.has(`${rIdx}:${cIdx}`) || (Boolean(st?.hiddenByMerge) && !vMergedCells.has(`${rIdx}:${cIdx}`));
        const isVMerge = vMergedCells.has(`${rIdx}:${cIdx}`);

        const tcAttrs: string[] = [];
        if (colSpan && colSpan > 1) tcAttrs.push(`gridSpan="${colSpan}"`);
        if (rowSpan && rowSpan > 1) tcAttrs.push(`rowSpan="${rowSpan}"`);
        if (isHMerge) tcAttrs.push('hMerge="1"');
        if (isVMerge) tcAttrs.push('vMerge="1"');

        const fillHex =
          st?.bg ||
          (isHeader
            ? el.tableHeaderBg || '#F1F5F9'
            : el.tableStriped && bodyIdx % 2 === 1
              ? '#F8FAFC'
              : el.fill || '#FFFFFF');
        const textHex = st?.color || el.color || '#181A1F';
        const isBold = st?.bold !== undefined ? st.bold : isHeader;
        const algn = st?.align === 'right' ? 'r' : st?.align === 'center' ? 'ctr' : 'l';
        const fontSize = Math.round((el.fontSize || 16) * 75);

        const lnW = borderPreset === 'none' ? 0 : 12700;
        const makeLn = (tag: string, enabled: boolean) =>
          enabled && borderPreset !== 'none'
            ? `<${tag} w="${lnW}">${borderLine}</${tag}>`
            : `<${tag}><a:noFill/></${tag}>`;

        const bordersXml =
          makeLn('a:lnL', borderPreset === 'all') +
          makeLn('a:lnR', borderPreset === 'all') +
          makeLn('a:lnT', borderPreset === 'all') +
          makeLn('a:lnB', borderPreset === 'all' || borderPreset === 'horizontal' || borderPreset === 'minimal');

        return `<a:tc${tcAttrs.length ? ' ' + tcAttrs.join(' ') : ''}>
          <a:txBody>
            <a:bodyPr/>
            <a:lstStyle/>
            <a:p><a:pPr algn="${algn}"/><a:r><a:rPr sz="${fontSize}" b="${isBold ? 1 : 0}">${paint(textHex, el.opacity)}<a:latin typeface="${escape(el.fontFamily || 'DM Sans')}"/></a:rPr><a:t>${escape(cellText)}</a:t></a:r></a:p>
          </a:txBody>
          <a:tcPr anchor="ctr">${bordersXml}${paint(fillHex, el.opacity)}</a:tcPr>
        </a:tc>`;
      }).join('');
      return `<a:tr h="${rowHeightEmu}">${cellsXml}</a:tr>`;
    })
    .join('');

  return `<p:graphicFrame>
    <p:nvGraphicFramePr>
      <p:cNvPr id="${id}" name="${name}"/>
      <p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr>
      <p:nvPr/>
    </p:nvGraphicFramePr>
    <p:xfrm><a:off x="${emu(el.x)}" y="${emu(el.y)}"/><a:ext cx="${emu(el.width)}" cy="${emu(el.height)}"/></p:xfrm>
    <a:graphic>
      <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
        <a:tbl>
          <a:tblPr firstRow="1" bandRow="${el.tableStriped ? 1 : 0}"/>
          <a:tblGrid>${colWidthsEmu.map((w) => `<a:gridCol w="${w}"/>`).join('')}</a:tblGrid>
          ${rowsXml}
        </a:tbl>
      </a:graphicData>
    </a:graphic>
  </p:graphicFrame>`;
}

const CHART_SERIES_PALETTE = ['3B4BE0', 'EA5216', '16A34A', 'D97706', '7C3AED', '0891B2'];

function buildChartXml(chart: DeckChartData, escape: (text: string) => string): string {
  const rows = chart.rows || [];
  const seriesNames = chart.seriesNames && chart.seriesNames.length > 0 ? chart.seriesNames : ['Series 1'];
  const palette = (chart.seriesColors || []).map((c) => rgb(c)).filter(Boolean) as string[];

  const catPts = rows
    .map((r, i) => `<c:pt idx="${i}"><c:v>${escape(r.label)}</c:v></c:pt>`)
    .join('');
  const catXml = `<c:cat><c:strRef><c:strCache><c:ptCount val="${rows.length}"/>${catPts}</c:strCache></c:strRef></c:cat>`;

  const seriesXml = seriesNames
    .map((sName, sIdx) => {
      const valPts = rows
        .map((r, i) => {
          const val = Number(r.values?.[sIdx] ?? 0);
          return `<c:pt idx="${i}"><c:v>${Number.isFinite(val) ? val : 0}</c:v></c:pt>`;
        })
        .join('');
      const colorHex = palette[sIdx] || CHART_SERIES_PALETTE[sIdx % CHART_SERIES_PALETTE.length];
      return `<c:ser>
        <c:idx val="${sIdx}"/>
        <c:order val="${sIdx}"/>
        <c:tx><c:strRef><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${escape(sName)}</c:v></c:pt></c:strCache></c:strRef></c:tx>
        <c:spPr><a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill></c:spPr>
        ${catXml}
        <c:val><c:numRef><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${rows.length}"/>${valPts}</c:numCache></c:numRef></c:val>
      </c:ser>`;
    })
    .join('');

  const type = chart.chartType || 'bar';
  let plotBody = '';
  let axesXml = '';

  if (type === 'pie') {
    plotBody = `<c:pieChart><c:varyColors val="1"/>${seriesXml}</c:pieChart>`;
  } else if (type === 'donut') {
    plotBody = `<c:doughnutChart><c:varyColors val="1"/>${seriesXml}<c:holeSize val="50"/></c:doughnutChart>`;
  } else {
    if (type === 'line') {
      plotBody = `<c:lineChart><c:grouping val="standard"/>${seriesXml}<c:axId val="1"/><c:axId val="2"/></c:lineChart>`;
    } else if (type === 'area') {
      plotBody = `<c:areaChart><c:grouping val="standard"/>${seriesXml}<c:axId val="1"/><c:axId val="2"/></c:areaChart>`;
    } else {
      const grouping = type === 'stacked_bar' ? 'stacked' : 'clustered';
      plotBody = `<c:barChart><c:barDir val="col"/><c:grouping val="${grouping}"/>${seriesXml}<c:axId val="1"/><c:axId val="2"/></c:barChart>`;
    }
    axesXml = `<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:crossAx val="2"/></c:catAx>
      <c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:crossAx val="1"/></c:valAx>`;
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:chart>
    <c:plotArea>
      <c:layout/>
      ${plotBody}
      ${axesXml}
    </c:plotArea>
    ${chart.showLegend !== false ? '<c:legend><c:legendPos val="b"/></c:legend>' : ''}
    <c:plotVisOnly val="1"/>
  </c:chart>
</c:chartSpace>`;
}

// PowerPoint uses EMUs and hundredths of a point. All coordinates are Deck pixels at 96 dpi.
// Embedded raster data only. Remote assets aren't fetched. Gradients use their base fill,
// tables emit native <a:tbl> graphicFrames, charts emit native <c:chart> + ppt/charts/chartN.xml.
export function exportCanvasSlide(
  slide: DeckSlide,
  page: number,
  files: Record<string, Uint8Array>,
  escape: (text: string) => string,
  deckState?: Pick<DeckState, 'masterSlides'>
) {
  const effectiveSlide = resolveEffectiveSlide(slide, deckState);
  const relationships: string[] = [];
  const shapes: string[] = [];
  const contentTypes: string[] = [];

  function draw(el: DeckCanvasElement) {
    const id = shapes.length + 2;
    const name = escape(el.name || el.kind + ' ' + id);
    const transform = `<a:xfrm rot="${Math.round((el.rotation ?? 0) * 60000)}"><a:off x="${emu(el.x)}" y="${emu(el.y)}"/><a:ext cx="${emu(el.width)}" cy="${emu(el.height)}"/></a:xfrm>`;

    if (el.kind === 'image') {
      const match = /^data:image\/(png|jpe?g|gif|webp);base64,/i.exec(el.src || '');
      if (match && el.src) {
        const ext = match[1].toLowerCase().replace(/^jpg$/, 'jpeg');
        const file = `slide${page}-image${id}.${ext}`;
        files['ppt/media/' + file] = Uint8Array.from(atob(el.src.slice(match[0].length)), (c) => c.charCodeAt(0));
        relationships.push(
          `<Relationship Id="img${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${file}"/>`
        );
        shapes.push(`<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}" descr="${escape(el.alt || '')}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
          <p:blipFill><a:blip r:embed="img${id}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
          <p:spPr>${transform}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`);
        return;
      }
    }

    if (el.kind === 'table' && el.tableData) {
      shapes.push(buildNativeTableGraphicFrame(el, id, name, escape));
      return;
    }

    if (el.kind === 'chart' && el.chartData) {
      const chartNum = nextChartNumber(files);
      const chartPath = `ppt/charts/chart${chartNum}.xml`;
      files[chartPath] = strToU8(buildChartXml(el.chartData, escape));
      const relId = `chart${chartNum}`;
      relationships.push(
        `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartNum}.xml"/>`
      );
      contentTypes.push(
        `<Override PartName="/${chartPath}" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`
      );
      shapes.push(`<p:graphicFrame>
        <p:nvGraphicFramePr>
          <p:cNvPr id="${id}" name="${name}"/>
          <p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr>
          <p:nvPr/>
        </p:nvGraphicFramePr>
        <p:xfrm><a:off x="${emu(el.x)}" y="${emu(el.y)}"/><a:ext cx="${emu(el.width)}" cy="${emu(el.height)}"/></p:xfrm>
        <a:graphic>
          <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
            <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${relId}"/>
          </a:graphicData>
        </a:graphic>
      </p:graphicFrame>`);
      return;
    }

    const paragraphs = buildTextParagraphsXml(el, escape);
    const hasText = Boolean(
      (el.kind === 'text' && el.richSpans && el.richSpans.length > 0) ||
      el.text || el.label || el.qrValue || el.alt || el.iconName || el.portalSceneId
    );
    const preset = presets[el.shapeType || ''] || 'rect';
    const anchor = el.verticalAlign === 'middle' ? 'ctr' : el.verticalAlign === 'bottom' ? 'b' : el.kind === 'text' ? 't' : 'ctr';
    const body = hasText
      ? `<p:txBody><a:bodyPr lIns="0" rIns="0" tIns="0" bIns="0" anchor="${anchor}"/><a:lstStyle/>${paragraphs}</p:txBody>`
      : '';
    const dashVal = el.strokeDash === 'dashed' ? 'dash' : el.strokeDash === 'dotted' ? 'dot' : 'solid';
    shapes.push(`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="${el.kind === 'text' ? 1 : 0}"/><p:nvPr/></p:nvSpPr>
      <p:spPr>${transform}<a:prstGeom prst="${preset}"><a:avLst/></a:prstGeom>${paint(el.fill, el.opacity)}
      <a:ln w="${emu(el.strokeWidth || 0)}">${paint(el.strokeWidth ? el.stroke : undefined, el.opacity)}<a:prstDash val="${dashVal}"/></a:ln></p:spPr>${body}</p:sp>`);
  }

  (effectiveSlide.elements || [])
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
    .forEach(draw);

  return {
    shapes,
    relationships: relationships.join(''),
    contentTypes,
    background: rgb(getSlideBgColor(effectiveSlide)),
  };
}
