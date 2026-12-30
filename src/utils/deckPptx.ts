import { XMLParser } from 'fast-xml-parser';
import { strFromU8 } from 'fflate';
import {
  createDeckCanvasElement,
  nextDeckElId,
  type DeckCanvasElement,
  type DeckShapeType,
  type DeckTableCellStyle,
} from './deckCanvas';
import type { DeckChartData, DeckChartType } from './deckEngine';

type Xml = { [key: string]: Xml[] } & { ':@'?: Record<string, string>, '#text'?: string };
const parser = new XMLParser({
  preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: '',
  parseTagValue: false, trimValues: false,
});

function read(data?: Uint8Array): Xml[] {
  if (!data) return [];
  const xml = strFromU8(data);
  if (/<!DOCTYPE/i.test(xml)) throw new Error('Unsupported PowerPoint XML document type.');
  return parser.parse(xml);
}

function tag(node: Xml) {
  return Object.keys(node).find(k => k !== ':@') || Object.keys(node)[0];
}

function children(node?: Xml): Xml[] {
  return node && Array.isArray(node[tag(node)]) ? node[tag(node)] : [];
}

function all(nodes: Xml[], name: string): Xml[] {
  return nodes.flatMap(node => tag(node) === name ? [node] : all(children(node), name));
}

function attrs(nodes: Xml[], name: string) {
  return all(nodes, name)[0]?.[':@'] ?? {};
}

function color(nodes: Xml[]) {
  const hex = attrs(nodes, 'a:srgbClr').val;
  return /^[0-9a-f]{6}$/i.test(hex) ? '#' + hex : undefined;
}

function links(data?: Uint8Array) {
  const result = new Map<string, string>();
  for (const node of all(read(data), 'Relationship')) {
    const rel = node[':@'];
    if (rel?.Target && rel.TargetMode !== 'External') result.set(rel.Id, rel.Target);
  }
  return result;
}

const presets = new Map<string, DeckShapeType>([
  ['rect', 'rect'], ['roundRect', 'rounded'], ['ellipse', 'circle'],
  ['triangle', 'triangle'], ['diamond', 'diamond'], ['star5', 'star'],
]);

type Box = Pick<DeckCanvasElement, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'groupId'>;

// Map child coordinates through the group viewport, then rotate about its center.
function project(box: Box, transforms: Xml[], sx: number, sy: number) {
  for (const transform of transforms) {
    const parts = children(transform);
    const off = attrs(parts, 'a:off');
    const ext = attrs(parts, 'a:ext');
    const origin = attrs(parts, 'a:chOff');
    const range = attrs(parts, 'a:chExt');
    const width = Number(ext.cx) * sx;
    const height = Number(ext.cy) * sy;
    const kx = Number(ext.cx) / Number(range.cx);
    const ky = Number(ext.cy) / Number(range.cy);
    if (![kx, ky].every(n => Number.isFinite(n) && n > 0)) continue;
    const x = (box.x + box.width / 2 - Number(origin.x || 0) * sx) * kx - width / 2;
    const y = (box.y + box.height / 2 - Number(origin.y || 0) * sy) * ky - height / 2;
    const degrees = Number(transform[':@']?.rot || 0) / 60000;
    const angle = degrees * Math.PI / 180;
    box.width *= kx;
    box.height *= ky;
    box.x = Number(off.x || 0) * sx + width / 2 + x * Math.cos(angle) - y * Math.sin(angle) - box.width / 2;
    box.y = Number(off.y || 0) * sy + height / 2 + x * Math.sin(angle) + y * Math.cos(angle) - box.height / 2;
    box.rotation = (box.rotation || 0) + degrees;
  }
}

function resolvePptTarget(target?: string): string | undefined {
  if (!target) return undefined;
  if (target.startsWith('/ppt/')) return target.slice(1);
  if (target.startsWith('/')) return target.slice(1);
  if (target.startsWith('../')) return 'ppt/' + target.replace(/^(\.\.\/)+/, '');
  if (target.startsWith('ppt/')) return target;
  return 'ppt/' + target.replace(/^\.\//, '');
}

function parseTableGraphicFrame(
  parts: Xml[],
  box: Box & { zIndex: number },
  sy: number
): DeckCanvasElement | null {
  const tblNode = all(parts, 'a:tbl')[0];
  if (!tblNode) return null;
  const tblParts = children(tblNode);
  const tblPr = tblParts.find(p => tag(p) === 'a:tblPr');
  const firstRowAttr = tblPr?.[':@']?.firstRow;
  const bandRowAttr = tblPr?.[':@']?.bandRow;
  const tableStriped = bandRowAttr === '1' || bandRowAttr === 'true';

  const tblGrid = tblParts.find(p => tag(p) === 'a:tblGrid');
  const gridCols = tblGrid ? children(tblGrid).filter(p => tag(p) === 'a:gridCol') : [];
  const rawWidths = gridCols.map(gc => Number(gc[':@']?.w || 0));
  const widthSum = rawWidths.reduce((s, w) => s + (w > 0 ? w : 0), 0);
  const tableColWidths =
    rawWidths.length > 0 && widthSum > 0 && rawWidths.every(w => w > 0)
      ? rawWidths.map(w => Math.round((w / widthSum) * 10000) / 10000)
      : undefined;

  const trNodes = tblParts.filter(p => tag(p) === 'a:tr');
  if (trNodes.length === 0) return null;

  const hasHeader = firstRowAttr !== '0';
  const parsedRows: string[][] = [];
  const tableCellStyles: Record<string, DeckTableCellStyle> = {};
  let hasL = false;
  let hasR = false;
  let hasT = false;
  let hasB = false;
  let borderColor: string | undefined;
  let tableHeaderBg: string | undefined;
  let bodyBg: string | undefined;
  let firstTextColor: string | undefined;
  let firstFontSize: number | undefined;
  let firstFontFamily: string | undefined;

  trNodes.forEach((trNode, rIdx) => {
    const tcNodes = children(trNode).filter(p => tag(p) === 'a:tc');
    const isHeader = hasHeader && rIdx === 0;
    const bodyIdx = hasHeader ? rIdx - 1 : rIdx;
    const rowValues: string[] = [];

    tcNodes.forEach((tcNode, cIdx) => {
      const tcAttrs = tcNode[':@'] ?? {};
      const tcParts = children(tcNode);
      const cellText = all(tcParts, 'a:p')
        .map(p => all(children(p), 'a:t').map(t => children(t)[0]?.['#text'] ?? '').join(''))
        .join('\n');
      rowValues.push(cellText);

      const algn = attrs(tcParts, 'a:pPr').algn;
      const align = algn === 'ctr' ? 'center' : algn === 'r' ? 'right' : algn === 'l' ? 'left' : undefined;
      const rPr = all(tcParts, 'a:rPr')[0];
      const rPrAttrs = rPr?.[':@'] ?? {};
      const bold = rPrAttrs.b !== undefined ? ['1', 'true'].includes(rPrAttrs.b) : undefined;
      const textColor = rPr ? color(children(rPr)) : undefined;
      if (!firstTextColor && textColor) firstTextColor = textColor;
      if (!firstFontSize && rPrAttrs.sz) {
        const parsedSz = Number(rPrAttrs.sz);
        if (Number.isFinite(parsedSz) && parsedSz > 0) {
          firstFontSize = Math.max(8, Math.round(parsedSz * 127 * sy));
        }
      }
      if (!firstFontFamily) {
        const typeface = attrs(tcParts, 'a:latin').typeface;
        if (typeface) firstFontFamily = typeface;
      }

      const tcPr = tcParts.find(p => tag(p) === 'a:tcPr');
      const tcPrParts = children(tcPr);
      const cellBg = color(tcPrParts.filter(p => tag(p) === 'a:solidFill'));

      const checkBorder = (lnTag: string) => {
        const ln = tcPrParts.find(p => tag(p) === lnTag);
        if (!ln) return false;
        const lnParts = children(ln);
        const noFill = lnParts.some(p => tag(p) === 'a:noFill');
        const lnColor = color(lnParts);
        const w = Number(ln[':@']?.w || 0);
        if (!noFill && (lnColor || w > 0)) {
          if (!borderColor && lnColor) borderColor = lnColor;
          return true;
        }
        return false;
      };
      if (checkBorder('a:lnL')) hasL = true;
      if (checkBorder('a:lnR')) hasR = true;
      if (checkBorder('a:lnT')) hasT = true;
      if (checkBorder('a:lnB')) hasB = true;

      const colSpan = Number(tcAttrs.gridSpan || 0);
      const rowSpan = Number(tcAttrs.rowSpan || 0);
      const hiddenByMerge = ['1', 'true'].includes(tcAttrs.hMerge) || ['1', 'true'].includes(tcAttrs.vMerge);

      const styleEntry: DeckTableCellStyle = {};
      if (align) styleEntry.align = align;
      if (cellBg) styleEntry.bg = cellBg;
      if (textColor) styleEntry.color = textColor;
      if (bold !== undefined) styleEntry.bold = bold;
      if (colSpan > 1) styleEntry.colSpan = colSpan;
      if (rowSpan > 1) styleEntry.rowSpan = rowSpan;
      if (hiddenByMerge) styleEntry.hiddenByMerge = true;

      if (Object.keys(styleEntry).length > 0) {
        const styleKey = isHeader ? `h:${cIdx}` : `${bodyIdx}:${cIdx}`;
        tableCellStyles[styleKey] = styleEntry;
      }

      if (isHeader && !tableHeaderBg && cellBg) tableHeaderBg = cellBg;
      if (!isHeader && !bodyBg && cellBg) bodyBg = cellBg;
    });

    parsedRows.push(rowValues);
  });

  const tableBorderPreset: DeckCanvasElement['tableBorderPreset'] =
    !hasL && !hasR && !hasT && !hasB
      ? 'none'
      : hasL || hasR || hasT
        ? 'all'
        : 'horizontal';

  const headers = hasHeader ? (parsedRows[0] || []) : [];
  const rows = hasHeader ? parsedRows.slice(1) : parsedRows;
  const tableMergeHeader =
    hasHeader && headers.length > 1 && tableCellStyles['h:0']?.colSpan === headers.length
      ? true
      : undefined;

  return createDeckCanvasElement('table', {
    ...box,
    tableData: { headers, rows },
    ...(tableColWidths ? { tableColWidths } : {}),
    ...(Object.keys(tableCellStyles).length > 0 ? { tableCellStyles } : {}),
    tableBorderPreset,
    ...(borderColor ? { tableBorderColor: borderColor } : {}),
    ...(tableStriped ? { tableStriped } : {}),
    ...(tableHeaderBg ? { tableHeaderBg } : {}),
    ...(tableMergeHeader ? { tableMergeHeader } : {}),
    ...(bodyBg ? { fill: bodyBg } : {}),
    ...(firstTextColor ? { color: firstTextColor } : {}),
    ...(firstFontSize ? { fontSize: firstFontSize } : {}),
    ...(firstFontFamily ? { fontFamily: firstFontFamily } : {}),
  });
}

function parseChartGraphicFrame(
  chartXmlBytes: Uint8Array,
  box: Box & { zIndex: number }
): DeckCanvasElement | null {
  const chartDoc = read(chartXmlBytes);
  const plotArea = all(chartDoc, 'c:plotArea')[0];
  if (!plotArea) return null;
  const plotChildren = children(plotArea);

  const pieNode = plotChildren.find(p => tag(p) === 'c:pieChart');
  const donutNode = plotChildren.find(p => tag(p) === 'c:doughnutChart');
  const lineNode = plotChildren.find(p => tag(p) === 'c:lineChart');
  const areaNode = plotChildren.find(p => tag(p) === 'c:areaChart');
  const barNode = plotChildren.find(p => tag(p) === 'c:barChart');

  let chartType: DeckChartType = 'bar';
  let plotNode: Xml | undefined;
  if (pieNode) {
    chartType = 'pie';
    plotNode = pieNode;
  } else if (donutNode) {
    chartType = 'donut';
    plotNode = donutNode;
  } else if (lineNode) {
    chartType = 'line';
    plotNode = lineNode;
  } else if (areaNode) {
    chartType = 'area';
    plotNode = areaNode;
  } else if (barNode) {
    const grouping = attrs(children(barNode), 'c:grouping').val;
    chartType = grouping === 'stacked' || grouping === 'percentStacked' ? 'stacked_bar' : 'bar';
    plotNode = barNode;
  }

  if (!plotNode) return null;

  const serNodes = children(plotNode)
    .filter(p => tag(p) === 'c:ser')
    .sort((a, b) => {
      const oa = Number(attrs(children(a), 'c:order').val ?? attrs(children(a), 'c:idx').val ?? 0);
      const ob = Number(attrs(children(b), 'c:order').val ?? attrs(children(b), 'c:idx').val ?? 0);
      return oa - ob;
    });

  const seriesNames: string[] = [];
  const rawSeriesColors: (string | undefined)[] = [];
  const seriesValues: Map<number, number>[] = [];
  const categories = new Map<number, string>();
  let maxRowCount = 0;

  serNodes.forEach((serNode, sIdx) => {
    const serParts = children(serNode);
    const txNode = serParts.find(p => tag(p) === 'c:tx');
    const txText = txNode ? (children(all(children(txNode), 'c:v')[0])[0]?.['#text'] ?? '') : '';
    seriesNames.push(txText || `Series ${sIdx + 1}`);

    const spPrNode = serParts.find(p => tag(p) === 'c:spPr');
    rawSeriesColors.push(spPrNode ? color(children(spPrNode)) : undefined);

    const catNode = serParts.find(p => tag(p) === 'c:cat');
    if (catNode) {
      const pts = all(children(catNode), 'c:pt');
      pts.forEach((pt, i) => {
        const ptIdx = Number(pt[':@']?.idx ?? i);
        const val = children(all(children(pt), 'c:v')[0])[0]?.['#text'] ?? '';
        if (Number.isFinite(ptIdx) && ptIdx >= 0) {
          if (!categories.has(ptIdx)) categories.set(ptIdx, val);
          maxRowCount = Math.max(maxRowCount, ptIdx + 1);
        }
      });
    }

    const valNode = serParts.find(p => tag(p) === 'c:val');
    const valMap = new Map<number, number>();
    if (valNode) {
      const pts = all(children(valNode), 'c:pt');
      pts.forEach((pt, i) => {
        const ptIdx = Number(pt[':@']?.idx ?? i);
        const raw = children(all(children(pt), 'c:v')[0])[0]?.['#text'] ?? '0';
        const num = Number(raw);
        if (Number.isFinite(ptIdx) && ptIdx >= 0) {
          valMap.set(ptIdx, Number.isFinite(num) ? num : 0);
          maxRowCount = Math.max(maxRowCount, ptIdx + 1);
        }
      });
    }
    seriesValues.push(valMap);
  });

  const rows: DeckChartData['rows'] = Array.from({ length: maxRowCount }, (_, i) => ({
    label: categories.get(i) ?? String(i + 1),
    values: seriesValues.map(m => m.get(i) ?? 0),
  }));

  const hasCustomColors = rawSeriesColors.some(Boolean);
  const defaultPalette = ['#3B4BE0', '#EA5216', '#16A34A', '#D97706', '#7C3AED', '#0891B2'];
  const seriesColors = hasCustomColors
    ? rawSeriesColors.map((c, idx) => c || defaultPalette[idx % defaultPalette.length])
    : undefined;
  const showLegend = all(chartDoc, 'c:legend').length > 0;

  return createDeckCanvasElement('chart', {
    ...box,
    chartData: {
      chartType,
      seriesNames: seriesNames.length > 0 ? seriesNames : ['Series 1'],
      rows,
      ...(seriesColors ? { seriesColors } : {}),
      showLegend,
    },
  });
}

function* layers(nodes: Xml[], transforms: Xml[] = [], groupId?: string):
  Generator<{ node: Xml; transforms: Xml[]; groupId?: string }> {
  for (const node of nodes) {
    if (tag(node) === 'p:grpSp') {
      const parts = children(node);
      const transform = all(children(parts.find(p => tag(p) === 'p:grpSpPr')), 'a:xfrm')[0];
      yield* layers(parts, transform ? [transform, ...transforms] : transforms, groupId || nextDeckElId('group'));
    } else if (['p:sp', 'p:pic', 'p:graphicFrame'].includes(tag(node))) {
      yield { node, transforms, groupId };
    }
  }
}

export function pptxCanvas(archive: Record<string, Uint8Array>, paths: string[]) {
  const presentation = read(archive['ppt/presentation.xml']);
  const rels = links(archive['ppt/_rels/presentation.xml.rels']);
  const ordered = all(presentation, 'p:sldId').map(node => {
    const target = rels.get(node[':@']?.['r:id'] ?? '') ?? '';
    return target.startsWith('/') ? target.slice(1) : 'ppt/' + target;
  });
  const size = attrs(presentation, 'p:sldSz');
  const cx = Number(size.cx) > 0 && Number.isFinite(Number(size.cx)) ? Number(size.cx) : 12192000;
  const cy = Number(size.cy) > 0 && Number.isFinite(Number(size.cy)) ? Number(size.cy) : 6858000;
  const canvasWidth = Math.max(200, Math.round(cx / 9525));
  const canvasHeight = Math.max(200, Math.round(cy / 9525));
  const sx = canvasWidth / cx;
  const sy = canvasHeight / cy;
  const images = new Map<string, string>();

  function convert(path: string) {
    const slide = read(archive[path]);
    const tree = children(all(slide, 'p:spTree')[0]);
    const media = links(archive[path.replace('slides/', 'slides/_rels/') + '.rels']);
    const layoutPath = [...media.values()].find(target => /\/slideLayouts\/[^/]+\.xml$/i.test(target));
    const placeholders = new Map<string, Xml>();
    if (layoutPath) {
      const layout = read(archive[layoutPath.replace(/^(\.\.\/|\/ppt\/)/, 'ppt/')]);
      for (const shape of all(layout, 'p:sp')) {
        const ph = all(children(shape), 'p:ph')[0];
        const transform = all(children(shape), 'a:xfrm')[0];
        if (ph && transform) placeholders.set(ph[':@']?.idx || '0', transform);
      }
    }
    const elements: DeckCanvasElement[] = [];
    let textIndex = 0;
    for (const { node, transforms, groupId } of layers(tree)) {
      const nodeTag = tag(node);
      const parts = children(node);
      const props = children(all(parts, 'p:spPr')[0]);
      const ph = all(parts, 'p:ph')[0];
      const transform =
        nodeTag === 'p:graphicFrame'
          ? (all(parts, 'p:xfrm')[0] ?? all(parts, 'a:xfrm')[0])
          : (all(props, 'a:xfrm')[0] ?? (ph && placeholders.get(ph[':@']?.idx || '0')));
      const off = attrs(children(transform), 'a:off');
      const ext = attrs(children(transform), 'a:ext');
      const text = all(parts, 'a:p').map(p => all(children(p), 'a:t')
        .map(t => children(t)[0]?.['#text'] ?? '').join('')).join('\n').trim();
      const positioned = Number(ext.cx) > 0 && Number(ext.cy) > 0;
      const box = {
        x: positioned ? Number(off.x || 0) * sx : canvasWidth * 0.05,
        y: positioned ? Number(off.y || 0) * sy : 48 + textIndex * 96,
        width: positioned ? Number(ext.cx) * sx : canvasWidth * 0.9,
        height: positioned ? Number(ext.cy) * sy : 88,
        rotation: Number(transform?.[':@']?.rot || 0) / 60000,
        zIndex: elements.length + 1,
      };
      if (positioned) project(box, transforms, sx, sy);
      if (!Object.values(box).every(Number.isFinite)) continue;
      if (groupId) Object.assign(box, { groupId });

      if (nodeTag === 'p:graphicFrame' && positioned) {
        const tableEl = parseTableGraphicFrame(parts, box, sy);
        if (tableEl) {
          elements.push(tableEl);
          continue;
        }
        const chartNode = all(parts, 'c:chart')[0];
        const chartRelId = chartNode?.[':@']?.['r:id'];
        const chartKey = resolvePptTarget(chartRelId ? media.get(chartRelId) : undefined);
        if (chartKey && archive[chartKey]) {
          const chartEl = parseChartGraphicFrame(archive[chartKey], box);
          if (chartEl) {
            elements.push(chartEl);
            continue;
          }
        }
        continue;
      }

      if (nodeTag === 'p:pic' && positioned) {
        const target = media.get(attrs(parts, 'a:blip')['r:embed']);
        const key = target?.replace(/^(\.\.\/|\/ppt\/)/, 'ppt/');
        const format = key?.match(/^ppt\/media\/[^/]+\.(png|jpe?g|gif|webp)$/i)?.[1];
        if (!key || !format || !archive[key]) continue;
        if (!images.has(key)) {
          const bytes = archive[key];
          let binary = '';
          for (let i = 0; i < bytes.length; i += 8192) {
            binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
          }
          images.set(key, 'data:image/' + format.toLowerCase().replace(/^jpg$/, 'jpeg') + ';base64,' + btoa(binary));
        }
        elements.push(createDeckCanvasElement('image', {
          ...box, src: images.get(key), alt: attrs(parts, 'p:cNvPr').descr || '', borderRadius: 0,
        }));
        continue;
      }
      const shapeType = presets.get(attrs(props, 'a:prstGeom').prst);
      const fill = color(props.filter(p => tag(p) === 'a:solidFill'));
      const line = all(props, 'a:ln')[0];
      const stroke = color(children(line));
      if (positioned && shapeType && (fill || stroke)) {
        elements.push(createDeckCanvasElement('shape', {
          ...box, shapeType, fill: fill || 'transparent', stroke,
          strokeWidth: stroke ? Number(line?.[':@']?.w || 12700) * sx : 0,
          borderRadius: shapeType === 'rounded' ? 16 : 0,
        }));
      }
      if (!text) continue;
      const run = all(parts, 'a:rPr')[0] || all(parts, 'a:defRPr')[0];
      const style = run?.[':@'] ?? {};
      const align = attrs(parts, 'a:pPr').algn;
      elements.push(createDeckCanvasElement('text', {
        ...box, text, zIndex: elements.length + 1,
        fontSize: Math.max(1, Math.round((Number(style.sz) || 1800) * 127 * sy)),
        fontWeight: ['1', 'true'].includes(style.b) ? 700 : 400,
        italic: ['1', 'true'].includes(style.i),
        align: align === 'ctr' ? 'center' : align === 'r' ? 'right' : 'left',
        color: color(children(run)) || '#181a1f',
      }));
      textIndex++;
    }
    return elements.length ? { elements, backgroundColor: color(all(slide, 'p:bg')) || '#ffffff' } : {};
  }
  return { paths: ordered.length && ordered.every(p => archive[p]) ? ordered : paths, convert, canvasWidth, canvasHeight };
}
