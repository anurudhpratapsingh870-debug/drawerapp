import { XMLParser } from 'fast-xml-parser';
import { strFromU8, unzipSync } from 'fflate';
import type { DeckChartData } from './deckEngine';

export interface ParsedXlsxSheet {
  name: string;
  headers: string[];
  rows: string[][];
}

export interface ParsedXlsxWorkbook {
  sheets: ParsedXlsxSheet[];
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  trimValues: false,
});

function parseXmlSafe(data?: Uint8Array): Record<string, unknown> {
  if (!data) return {};
  const xml = strFromU8(data);
  if (/<!DOCTYPE/i.test(xml)) {
    throw new Error('Unsupported XML document type in XLSX archive.');
  }
  return (xmlParser.parse(xml) as Record<string, unknown>) || {};
}

function asArray<T>(val: T | T[] | undefined | null): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function extractXmlText(node: unknown): string {
  if (node === undefined || node === null) return '';
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractXmlText).join('');
  }
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if ('#text' in obj && obj['#text'] !== undefined) {
      return String(obj['#text']);
    }
    if ('t' in obj) {
      return extractXmlText(obj.t);
    }
    if ('r' in obj) {
      return asArray(obj.r).map(extractXmlText).join('');
    }
  }
  return '';
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    const code = upper.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      idx = idx * 26 + (code - 64);
    }
  }
  return Math.max(0, idx - 1);
}

function parseCellRef(ref?: string): { row: number; col: number } | null {
  if (!ref) return null;
  const match = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!match) return null;
  return {
    col: colLettersToIndex(match[1]),
    row: Math.max(0, Number(match[2]) - 1),
  };
}

function parseSharedStrings(archive: Record<string, Uint8Array>): string[] {
  const key = Object.keys(archive).find((k) => /^xl\/sharedStrings\.xml$/i.test(k));
  if (!key) return [];
  const doc = parseXmlSafe(archive[key]);
  const sst = doc.sst as Record<string, unknown> | undefined;
  if (!sst) return [];
  return asArray(sst.si).map((si) => extractXmlText(si));
}

function resolveWorksheetTargets(
  archive: Record<string, Uint8Array>
): { name: string; path: string }[] {
  const wbKey = Object.keys(archive).find((k) => /^xl\/workbook\.xml$/i.test(k));
  const relsKey = Object.keys(archive).find((k) => /^xl\/_rels\/workbook\.xml\.rels$/i.test(k));
  const relMap = new Map<string, string>();

  if (relsKey) {
    const relDoc = parseXmlSafe(archive[relsKey]);
    const relRoot = relDoc.Relationships as Record<string, unknown> | undefined;
    for (const rel of asArray(relRoot?.Relationship) as Record<string, unknown>[]) {
      const id = String(rel['@_Id'] || '');
      const target = String(rel['@_Target'] || '');
      if (id && target) {
        const normalized = target.startsWith('/')
          ? target.slice(1)
          : target.startsWith('xl/')
            ? target
            : `xl/${target.replace(/^\.\//, '')}`;
        relMap.set(id, normalized);
      }
    }
  }

  if (wbKey) {
    const wbDoc = parseXmlSafe(archive[wbKey]);
    const wb = wbDoc.workbook as Record<string, unknown> | undefined;
    const sheetsNode = wb?.sheets as Record<string, unknown> | undefined;
    const sheetDefs = asArray(sheetsNode?.sheet) as Record<string, unknown>[];
    const resolved: { name: string; path: string }[] = [];
    sheetDefs.forEach((s, idx) => {
      const name = String(s['@_name'] || `Sheet ${idx + 1}`);
      const rid = String(s['@_r:id'] || '');
      const target = relMap.get(rid) || `xl/worksheets/sheet${idx + 1}.xml`;
      if (archive[target]) {
        resolved.push({ name, path: target });
      }
    });
    if (resolved.length > 0) return resolved;
  }

  return Object.keys(archive)
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = Number(/sheet(\d+)\.xml$/i.exec(a)?.[1] || 0);
      const nb = Number(/sheet(\d+)\.xml$/i.exec(b)?.[1] || 0);
      return na - nb;
    })
    .map((path, idx) => ({ name: `Sheet ${idx + 1}`, path }));
}

function parseWorksheetGrid(
  xmlBytes: Uint8Array,
  sharedStrings: string[]
): { headers: string[]; rows: string[][] } {
  const doc = parseXmlSafe(xmlBytes);
  const worksheet = doc.worksheet as Record<string, unknown> | undefined;
  const sheetData = worksheet?.sheetData as Record<string, unknown> | undefined;
  const rawRows = asArray(sheetData?.row) as Record<string, unknown>[];

  const rowMap = new Map<number, Map<number, string>>();
  let maxRow = -1;
  let maxCol = -1;
  let autoRowIdx = 0;

  for (const rNode of rawRows) {
    const explicitRow = rNode['@_r'] ? Math.max(0, Number(rNode['@_r']) - 1) : autoRowIdx;
    autoRowIdx = explicitRow + 1;
    let autoColIdx = 0;

    for (const cNode of asArray(rNode.c) as Record<string, unknown>[]) {
      const parsedRef = parseCellRef(cNode['@_r'] as string | undefined);
      const rowIdx = parsedRef ? parsedRef.row : explicitRow;
      const colIdx = parsedRef ? parsedRef.col : autoColIdx;
      autoColIdx = colIdx + 1;

      const cellType = String(cNode['@_t'] || '');
      let value = '';
      if (cellType === 's') {
        const strIdx = Number(extractXmlText(cNode.v));
        value = Number.isFinite(strIdx) && strIdx >= 0 ? (sharedStrings[strIdx] ?? '') : '';
      } else if (cellType === 'inlineStr') {
        value = extractXmlText(cNode.is);
      } else if (cellType === 'b') {
        const raw = extractXmlText(cNode.v).trim().toLowerCase();
        value = raw === '1' || raw === 'true' ? 'TRUE' : 'FALSE';
      } else {
        value = extractXmlText(cNode.v);
      }

      if (value !== '') {
        maxRow = Math.max(maxRow, rowIdx);
        maxCol = Math.max(maxCol, colIdx);
      }
      if (!rowMap.has(rowIdx)) rowMap.set(rowIdx, new Map());
      rowMap.get(rowIdx)!.set(colIdx, value);
    }
  }

  if (maxRow < 0 || maxCol < 0) {
    return { headers: [], rows: [] };
  }

  // Find first non-empty row as header start
  let firstNonEmptyRow = 0;
  while (firstNonEmptyRow <= maxRow) {
    const cols = rowMap.get(firstNonEmptyRow);
    const hasData = cols && Array.from(cols.values()).some((v) => v.trim() !== '');
    if (hasData) break;
    firstNonEmptyRow += 1;
  }

  const colCount = maxCol + 1;
  const toRowArray = (rIdx: number): string[] => {
    const cols = rowMap.get(rIdx);
    const arr: string[] = [];
    for (let c = 0; c < colCount; c++) {
      arr.push(cols?.get(c) ?? '');
    }
    return arr;
  };

  const headers = toRowArray(firstNonEmptyRow).map((h, i) => h || `Column ${i + 1}`);
  const rows: string[][] = [];
  for (let r = firstNonEmptyRow + 1; r <= maxRow; r++) {
    const arr = toRowArray(r);
    if (arr.some((cell) => cell !== '')) {
      rows.push(arr);
    }
  }

  return { headers, rows };
}

export function parseXlsxBytesToTables(bytes: Uint8Array): ParsedXlsxWorkbook {
  const archive = unzipSync(bytes);
  const sharedStrings = parseSharedStrings(archive);
  const targets = resolveWorksheetTargets(archive);
  const sheets: ParsedXlsxSheet[] = targets.map((t) => {
    const grid = parseWorksheetGrid(archive[t.path], sharedStrings);
    return {
      name: t.name,
      headers: grid.headers,
      rows: grid.rows,
    };
  });
  return { sheets };
}

function parseNumericCell(raw?: string): number {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/[$,%\s,]/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function xlsxSheetToChartData(sheet: ParsedXlsxSheet): DeckChartData {
  const headers = sheet.headers || [];
  const rows = sheet.rows || [];
  if (headers.length <= 1) {
    return {
      chartType: 'bar',
      unit: '',
      seriesNames: [headers[0] || 'Value'],
      rows: rows.map((r, idx) => ({
        label: r[0] || `Row ${idx + 1}`,
        values: [parseNumericCell(r[0])],
      })),
    };
  }

  const seriesNames = headers.slice(1).map((h, i) => h.trim() || `Series ${i + 1}`);
  return {
    chartType: 'bar',
    unit: '',
    seriesNames,
    rows: rows.map((r, idx) => ({
      label: String(r[0] ?? '').trim() || `Row ${idx + 1}`,
      values: seriesNames.map((_, sIdx) => parseNumericCell(r[sIdx + 1])),
    })),
  };
}
