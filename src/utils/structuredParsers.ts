import { ExcalidrawElement, Point } from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';
import { createTableElement } from './canvasProEngine';

export interface ParsedSQLColumn {
  name: string;
  type: string;
  isPrimaryKey: boolean;
  isUnique?: boolean;
  isNotNull?: boolean;
  referencesTable?: string;
}

export interface ParsedSQLTable {
  name: string;
  columns: ParsedSQLColumn[];
  foreignKeys: { fromCol: string; toTable: string; cardinality?: '1:1' | '1:N' }[];
}

/**
 * Detects whether pasted or imported text contains SQL CREATE TABLE DDL statements.
 */
export function looksLikeSQLDDL(text: string): boolean {
  return /\bCREATE\s+TABLE\b/i.test(text);
}

/**
 * Detects whether text is a structured JSON object/schema with nested keys (not raw Excalidraw JSON).
 */
export function looksLikeStructuredJSON(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return false;
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
    // Exclude Excalidraw or Velum vault files
    if (parsed.type === 'excalidraw' || parsed.format === 'velum-offline-vault' || parsed.type === 'excalidrawlib') {
      return false;
    }
    return Object.keys(parsed).length >= 2;
  } catch {
    return false;
  }
}

export function extractSQLTables(sql: string): ParsedSQLTable[] {
  const tables: ParsedSQLTable[] = [];
  const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:["`\[]?\w+["`\]]?\.)?["`\[]?([a-zA-Z0-9_]+)["`\]]?\s*\(([\s\S]*?)\)\s*;/gi;

  const normalizedSql = sql.trim().endsWith(';') ? sql : `${sql.trim()};`;
  let match: RegExpExecArray | null;

  while ((match = tableRegex.exec(normalizedSql)) !== null) {
    const tableName = match[1];
    const body = match[2];
    const columns: ParsedSQLColumn[] = [];
    const foreignKeys: { fromCol: string; toTable: string; cardinality?: '1:1' | '1:N' }[] = [];

    // Split top-level comma-separated lines (respecting parens like VARCHAR(255))
    const entries: string[] = [];
    let depth = 0;
    let current = '';
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) {
        if (current.trim()) entries.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    if (current.trim()) entries.push(current.trim());

    for (const rawLine of entries) {
      const line = rawLine.replace(/--.*$/gm, '').trim();
      if (!line) continue;

      // Table-level FOREIGN KEY constraint
      const fkMatch = line.match(
        /FOREIGN\s+KEY\s*\(\s*["`\[]?([a-zA-Z0-9_]+)["`\]]?\s*\)\s+REFERENCES\s+(?:["`\[]?\w+["`\]]?\.)?["`\[]?([a-zA-Z0-9_]+)["`\]]?/i
      );
      if (fkMatch) {
        const col = columns.find((c) => c.name === fkMatch[1]);
        if (col) col.referencesTable = fkMatch[2];
        foreignKeys.push({
          fromCol: fkMatch[1],
          toTable: fkMatch[2],
          cardinality: col?.isUnique ? '1:1' : '1:N',
        });
        continue;
      }

      // Table-level PRIMARY KEY (id)
      const tablePkMatch = line.match(/^(?:CONSTRAINT\s+\w+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i);
      if (tablePkMatch) {
        const pkCols = tablePkMatch[1].split(',').map((s) => s.replace(/["`\[\]\s]/g, ''));
        for (const c of columns) {
          if (pkCols.includes(c.name)) c.isPrimaryKey = true;
        }
        continue;
      }

      if (/^(UNIQUE|CONSTRAINT|INDEX|KEY|CHECK)\b/i.test(line)) {
        continue;
      }

      const colMatch = line.match(/^["`\[]?([a-zA-Z0-9_]+)["`\]]?\s+([a-zA-Z0-9_]+(?:\s*\([^)]+\))?)/i);
      if (!colMatch) continue;
      const colName = colMatch[1];
      const colType = colMatch[2].toUpperCase();
      const isPrimaryKey = /\bPRIMARY\s+KEY\b/i.test(line);
      const isUnique = /\bUNIQUE\b/i.test(line);
      const isNotNull = /\bNOT\s+NULL\b/i.test(line);
      const inlineRef = line.match(/\bREFERENCES\s+(?:["`\[]?\w+["`\]]?\.)?["`\[]?([a-zA-Z0-9_]+)["`\]]?/i);
      const referencesTable = inlineRef ? inlineRef[1] : undefined;

      if (referencesTable) {
        foreignKeys.push({
          fromCol: colName,
          toTable: referencesTable,
          cardinality: isUnique ? '1:1' : '1:N',
        });
      }
      columns.push({ name: colName, type: colType, isPrimaryKey, isUnique, isNotNull, referencesTable });
    }

    if (columns.length > 0) {
      tables.push({ name: tableName, columns, foreignKeys });
    }
  }

  return tables;
}

/**
 * Offline deterministic SQL DDL -> Velum ERD diagram generator.
 * Produces rich multi-row ERD Table Cards (PK/FK/UQ/NN badges) + bound crow's-foot FK arrows.
 */
export function parseSQLDDLToElements(
  sql: string,
  anchor: Point,
  theme: 'light' | 'dark' = 'light'
): ExcalidrawElement[] {
  const parsedTables = extractSQLTables(sql);
  if (parsedTables.length === 0) return [];

  const elements: ExcalidrawElement[] = [];
  const tableElByName = new Map<string, ExcalidrawElement>();
  const colsPerRow = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(parsedTables.length))));
  const colSpacing = 350;
  const rowSpacing = 280;

  const strokeColor = theme === 'dark' ? '#93c5fd' : '#1d4ed8';
  const bgColor = theme === 'dark' ? '#172033' : '#f8fafc';

  parsedTables.forEach((tbl, idx) => {
    const colIdx = idx % colsPerRow;
    const rowIdx = Math.floor(idx / colsPerRow);
    const x = Math.round(anchor.x + colIdx * colSpacing);
    const y = Math.round(anchor.y + rowIdx * rowSpacing);

    const rows: string[][] = [
      [tbl.name, 'Type', 'Key'],
      ...tbl.columns.slice(0, 12).map((c) => [
        c.name,
        `${c.type}${c.isNotNull && !c.isPrimaryKey ? ' !' : ''}`,
        c.isPrimaryKey ? 'PK' : c.referencesTable ? `FK -> ${c.referencesTable}` : c.isUnique ? 'UQ' : '',
      ]),
    ];

    const tableEl: ExcalidrawElement = {
      ...createTableElement(x, y, rows.length, 3),
      shapeVariant: 'erd-table',
      text: tbl.name,
      strokeColor,
      backgroundColor: bgColor,
      width: 296,
      height: Math.max(128, rows.length * 34),
      tableData: { rows, headerRow: true },
    };

    tableElByName.set(tbl.name.toLowerCase(), tableEl);
    elements.push(tableEl);
  });

  // Add bound foreign-key crow's-foot arrows
  const arrowStroke = theme === 'dark' ? '#fbbf24' : '#b45309';
  parsedTables.forEach((tbl) => {
    const fromEl = tableElByName.get(tbl.name.toLowerCase());
    if (!fromEl) return;
    for (const fk of tbl.foreignKeys) {
      const toEl = tableElByName.get(fk.toTable.toLowerCase());
      if (!toEl || toEl.id === fromEl.id) continue;

      const fromCenter = { x: fromEl.x + fromEl.width / 2, y: fromEl.y + fromEl.height / 2 };
      const toCenter = { x: toEl.x + toEl.width / 2, y: toEl.y + toEl.height / 2 };
      const dx = toCenter.x - fromCenter.x;
      const dy = toCenter.y - fromCenter.y;
      const startPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top');
      const endPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'left' : 'right') : (dy >= 0 ? 'top' : 'bottom');

      const sx = startPort === 'right' ? fromEl.x + fromEl.width : startPort === 'left' ? fromEl.x : fromCenter.x;
      const sy = startPort === 'bottom' ? fromEl.y + fromEl.height : startPort === 'top' ? fromEl.y : fromCenter.y;
      const ex = endPort === 'right' ? toEl.x + toEl.width : endPort === 'left' ? toEl.x : toCenter.x;
      const ey = endPort === 'bottom' ? toEl.y + toEl.height : endPort === 'top' ? toEl.y : toCenter.y;
      const card = fk.cardinality || '1:N';

      elements.push(
        createExcalidrawElement({
          type: 'arrow',
          x: sx,
          y: sy,
          width: ex - sx,
          height: ey - sy,
          points: [{ x: 0, y: 0 }, { x: ex - sx, y: ey - sy }],
          strokeColor: arrowStroke,
          strokeWidth: 2,
          arrowRouting: 'elbow',
          startArrowhead: card === '1:1' ? 'bar' : 'crowsfoot',
          endArrowhead: 'bar',
          text: `${fk.fromCol} (${card})`,
          startBinding: { elementId: fromEl.id, focus: 0, gap: 4, port: startPort },
          endBinding: { elementId: toEl.id, focus: 0, gap: 4, port: endPort },
        })
      );
    }
  });

  return elements;
}

/**
 * Detects whether pasted or imported text contains Prisma schema model blocks.
 */
export function looksLikePrismaSchema(text: string): boolean {
  return /\bmodel\s+[A-Z][a-zA-Z0-9_]*\s*\{[\s\S]*?\}/m.test(text);
}

export function extractPrismaModels(schema: string): ParsedSQLTable[] {
  const models: ParsedSQLTable[] = [];
  const modelRegex = /\bmodel\s+([A-Z][a-zA-Z0-9_]*)\s*\{([\s\S]*?)\}/gm;
  const modelNames = new Set<string>();
  const rawBlocks: Array<{ name: string; body: string }> = [];

  let match: RegExpExecArray | null;
  while ((match = modelRegex.exec(schema)) !== null) {
    modelNames.add(match[1]);
    rawBlocks.push({ name: match[1], body: match[2] });
  }

  for (const blk of rawBlocks) {
    const columns: ParsedSQLColumn[] = [];
    const foreignKeys: { fromCol: string; toTable: string; cardinality?: '1:1' | '1:N' }[] = [];
    const lines = blk.body.split(/\r?\n/);

    for (const rawLine of lines) {
      const clean = rawLine.replace(/\/\/.*$/g, '').trim();
      if (!clean || clean.startsWith('@@')) continue;

      const fieldMatch = clean.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s+([a-zA-Z_][a-zA-Z0-9_\[\]?]*)(.*)$/);
      if (!fieldMatch) continue;

      const fieldName = fieldMatch[1];
      const fieldType = fieldMatch[2];
      const rest = fieldMatch[3] || '';
      const baseType = fieldType.replace(/[\[\]?]/g, '');

      // Check @relation(fields: [userId], references: [id])
      const relMatch = rest.match(/@relation\s*\([^)]*fields:\s*\[([^\]]+)\]/);
      if (relMatch && modelNames.has(baseType)) {
        const fkCol = relMatch[1].split(',')[0].trim();
        const existing = columns.find((c) => c.name === fkCol);
        if (existing) existing.referencesTable = baseType;
        foreignKeys.push({
          fromCol: fkCol,
          toTable: baseType,
          cardinality: existing?.isUnique ? '1:1' : '1:N',
        });
        continue;
      }

      // Skip back-reference array fields pointing to another model
      if (modelNames.has(baseType) && (fieldType.includes('[') || !rest.includes('@relation'))) {
        if (modelNames.has(baseType)) continue;
      }

      const isPrimaryKey = /@id\b/.test(rest);
      const isUnique = /@unique\b/.test(rest);
      const isNotNull = !fieldType.endsWith('?') && !fieldType.includes('[');
      const fkFromExisting = foreignKeys.find((f) => f.fromCol === fieldName)?.toTable;
      columns.push({
        name: fieldName,
        type: fieldType,
        isPrimaryKey,
        isUnique,
        isNotNull,
        referencesTable: fkFromExisting,
      });
    }

    // Backfill FK references & 1:1 cardinality on scalar columns if relation appeared later
    for (const fk of foreignKeys) {
      const col = columns.find((c) => c.name === fk.fromCol);
      if (col) {
        if (!col.referencesTable) col.referencesTable = fk.toTable;
        if (col.isUnique) fk.cardinality = '1:1';
      }
    }

    if (columns.length > 0) {
      models.push({ name: blk.name, columns, foreignKeys });
    }
  }

  return models;
}

/**
 * Offline deterministic Prisma Schema -> Velum ERD diagram generator.
 * Produces native editable ERD tables (PK/FK/UQ rows) + bound 1:N / 1:1 crow's-foot FK arrows.
 */
export function parsePrismaSchemaToElements(
  schema: string,
  anchor: Point,
  theme: 'light' | 'dark' = 'light'
): ExcalidrawElement[] {
  const models = extractPrismaModels(schema);
  if (models.length === 0) return [];

  const elements: ExcalidrawElement[] = [];
  const tableElByName = new Map<string, ExcalidrawElement>();
  const colsPerRow = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(models.length))));
  const colSpacing = 350;
  const rowSpacing = 280;

  const strokeColor = theme === 'dark' ? '#818CF8' : '#4338CA';
  const bgColor = theme === 'dark' ? '#161B2E' : '#F8FAFC';

  models.forEach((mdl, idx) => {
    const colIdx = idx % colsPerRow;
    const rowIdx = Math.floor(idx / colsPerRow);
    const x = Math.round(anchor.x + colIdx * colSpacing);
    const y = Math.round(anchor.y + rowIdx * rowSpacing);

    const rows: string[][] = [
      [mdl.name, 'Type', 'Key'],
      ...mdl.columns.slice(0, 12).map((c) => [
        c.name,
        c.type,
        c.isPrimaryKey ? 'PK' : c.referencesTable ? `FK -> ${c.referencesTable}` : c.isUnique ? 'UQ' : '',
      ]),
    ];

    const tableEl: ExcalidrawElement = {
      ...createTableElement(x, y, rows.length, 3),
      shapeVariant: 'erd-table',
      text: mdl.name,
      strokeColor,
      backgroundColor: bgColor,
      width: 296,
      height: Math.max(128, rows.length * 34),
      tableData: { rows, headerRow: true },
    };

    tableElByName.set(mdl.name.toLowerCase(), tableEl);
    elements.push(tableEl);
  });

  const arrowStroke = theme === 'dark' ? '#FBBF24' : '#B45309';
  models.forEach((mdl) => {
    const fromEl = tableElByName.get(mdl.name.toLowerCase());
    if (!fromEl) return;
    for (const fk of mdl.foreignKeys) {
      const toEl = tableElByName.get(fk.toTable.toLowerCase());
      if (!toEl || toEl.id === fromEl.id) continue;

      const fromCenter = { x: fromEl.x + fromEl.width / 2, y: fromEl.y + fromEl.height / 2 };
      const toCenter = { x: toEl.x + toEl.width / 2, y: toEl.y + toEl.height / 2 };
      const dx = toCenter.x - fromCenter.x;
      const dy = toCenter.y - fromCenter.y;
      const startPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top');
      const endPort = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'left' : 'right') : (dy >= 0 ? 'top' : 'bottom');

      const sx = startPort === 'right' ? fromEl.x + fromEl.width : startPort === 'left' ? fromEl.x : fromCenter.x;
      const sy = startPort === 'bottom' ? fromEl.y + fromEl.height : startPort === 'top' ? fromEl.y : fromCenter.y;
      const ex = endPort === 'right' ? toEl.x + toEl.width : endPort === 'left' ? toEl.x : toCenter.x;
      const ey = endPort === 'bottom' ? toEl.y + toEl.height : endPort === 'top' ? toEl.y : toCenter.y;
      const card = fk.cardinality || '1:N';

      elements.push(
        createExcalidrawElement({
          type: 'arrow',
          x: sx,
          y: sy,
          width: ex - sx,
          height: ey - sy,
          points: [{ x: 0, y: 0 }, { x: ex - sx, y: ey - sy }],
          strokeColor: arrowStroke,
          strokeWidth: 2,
          arrowRouting: 'elbow',
          startArrowhead: card === '1:1' ? 'bar' : 'crowsfoot',
          endArrowhead: 'bar',
          text: `${fk.fromCol} (${card})`,
          startBinding: { elementId: fromEl.id, focus: 0, gap: 4, port: startPort },
          endBinding: { elementId: toEl.id, focus: 0, gap: 4, port: endPort },
        })
      );
    }
  });

  return elements;
}

/**
 * Offline deterministic JSON / JSON-Schema -> structured spatial node graph parser.
 */
export function parseJSONToDiagramElements(
  jsonText: string,
  anchor: Point,
  theme: 'light' | 'dark' = 'light'
): ExcalidrawElement[] {
  let parsed: Record<string, unknown>;
  try {
    const raw = JSON.parse(jsonText);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
    parsed = raw as Record<string, unknown>;
  } catch {
    return [];
  }

  const rootTitle =
    typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim()
      : 'Root Object';
  const sourceEntries =
    parsed.properties && typeof parsed.properties === 'object' && !Array.isArray(parsed.properties)
      ? Object.entries(parsed.properties as Record<string, unknown>)
      : Object.entries(parsed);

  if (sourceEntries.length === 0) return [];

  const elements: ExcalidrawElement[] = [];
  const rootStroke = theme === 'dark' ? '#93c5fd' : '#1d4ed8';
  const rootBg = theme === 'dark' ? '#172554' : '#eff6ff';
  const childStroke = theme === 'dark' ? '#86efac' : '#15803d';
  const childBg = theme === 'dark' ? '#14291f' : '#f0fdf4';
  const arrowColor = theme === 'dark' ? '#94a3b8' : '#475569';

  const scalarLines: string[] = [];
  const nestedEntities: { key: string; summary: string[] }[] = [];

  for (const [k, v] of sourceEntries.slice(0, 14)) {
    if (v && typeof v === 'object') {
      const subObj = Array.isArray(v)
        ? (v[0] && typeof v[0] === 'object' ? (v[0] as Record<string, unknown>) : null)
        : (v as Record<string, unknown>);
      const subKeys = subObj
        ? Object.entries(subObj)
            .slice(0, 6)
            .map(([sk, sv]) => `${sk}: ${Array.isArray(sv) ? 'array' : typeof sv}`)
        : [`items: ${Array.isArray(v) ? v.length : 0}`];
      nestedEntities.push({ key: k, summary: subKeys });
    } else {
      scalarLines.push(`${k}: ${v === null ? 'null' : typeof v}`);
    }
  }

  const rootEl = createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(anchor.x),
    y: Math.round(anchor.y),
    width: 220,
    height: Math.max(84, 42 + scalarLines.slice(0, 5).length * 18),
    text: [rootTitle, ...scalarLines.slice(0, 5)].join('\n'),
    strokeColor: rootStroke,
    backgroundColor: rootBg,
    fillStyle: 'solid',
  });
  elements.push(rootEl);

  nestedEntities.forEach((ent, idx) => {
    const childX = Math.round(anchor.x + 310);
    const childY = Math.round(anchor.y + idx * 130 - ((nestedEntities.length - 1) * 130) / 2);
    const childEl = createExcalidrawElement({
      type: 'rectangle',
      x: childX,
      y: childY,
      width: 220,
      height: Math.max(76, 40 + ent.summary.length * 17),
      text: [ent.key, ...ent.summary].join('\n'),
      strokeColor: childStroke,
      backgroundColor: childBg,
      fillStyle: 'solid',
    });
    elements.push(childEl);

    const sx = rootEl.x + rootEl.width;
    const sy = rootEl.y + rootEl.height / 2;
    const ex = childEl.x;
    const ey = childEl.y + childEl.height / 2;
    elements.push(
      createExcalidrawElement({
        type: 'arrow',
        x: sx,
        y: sy,
        width: ex - sx,
        height: ey - sy,
        points: [{ x: 0, y: 0 }, { x: ex - sx, y: ey - sy }],
        strokeColor: arrowColor,
        arrowRouting: 'elbow',
        startBinding: { elementId: rootEl.id, focus: 0, gap: 4, port: 'right' },
        endBinding: { elementId: childEl.id, focus: 0, gap: 4, port: 'left' },
      })
    );
  });

  return elements;
}
