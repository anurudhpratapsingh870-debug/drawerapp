/**
 * Calque Schema & ERD Engine
 *
 * Core domain engine supporting:
 * - SQL DDL (PostgreSQL / MySQL / SQLite) parsing and generation
 * - Prisma schema parsing and generation
 * - Drizzle ORM TypeScript schema generation
 * - Eraser ERD DSL parsing and generation
 * - Mermaid ERD & DBML export
 * - Crow's Foot ERD connector glyph calculation and field-level port snapping
 * - Architecture Drift Detection (Diagram vs. Infra definitions)
 * - Cloud Cost Reference Bill of Materials (BOM) Estimator
 */

export interface SchemaColumn {
  name: string;
  type: string;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
  isUnique?: boolean;
  isNullable?: boolean;
  defaultValue?: string;
  references?: {
    table: string;
    column: string;
  };
  comment?: string;
}

export interface SchemaIndex {
  name: string;
  columns: string[];
  unique?: boolean;
}

export interface SchemaEnum {
  name: string;
  values: string[];
}

export interface SchemaTable {
  name: string;
  comment?: string;
  columns: SchemaColumn[];
  indexes?: SchemaIndex[];
}

export type Cardinality = 'one-to-one' | 'one-to-many' | 'many-to-one' | 'many-to-many';

export interface SchemaRelationship {
  id: string;
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  cardinality: Cardinality;
  fromMandatory?: boolean;
  toMandatory?: boolean;
  onDelete?: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION';
  name?: string;
}

export interface SchemaDocument {
  dialect: 'postgresql' | 'mysql' | 'sqlite';
  tables: SchemaTable[];
  relationships: SchemaRelationship[];
  enums?: SchemaEnum[];
}

// ==========================================
// 1. SQL DDL PARSER
// ==========================================

export function parseSqlDdl(sql: string, dialect: 'postgresql' | 'mysql' | 'sqlite' = 'postgresql'): SchemaDocument {
  const tables: SchemaTable[] = [];
  const relationships: SchemaRelationship[] = [];
  const enums: SchemaEnum[] = [];

  // Remove single line comments (-- ...) and block comments (/* ... */)
  const cleanSql = sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/--.*$/gm, '')
    .trim();

  // Parse CREATE TYPE name AS ENUM ('a', 'b')
  const enumRegex = /CREATE\s+TYPE\s+(?:[`"']?([a-zA-Z0-9_.]+)[`"']?)\s+AS\s+ENUM\s*\(([^)]+)\)/gi;
  let enumMatch: RegExpExecArray | null;
  while ((enumMatch = enumRegex.exec(cleanSql)) !== null) {
    const name = enumMatch[1].replace(/[`"']/g, '').trim();
    const values = enumMatch[2]
      .split(',')
      .map((v) => v.trim().replace(/^['"]|['"]$/g, ''))
      .filter(Boolean);
    if (name && values.length > 0) enums.push({ name, values });
  }

  // Match CREATE TABLE statements (supporting optional schema.table namespace)
  const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"']?[a-zA-Z0-9_]+[`"']?(?:\.[`"']?[a-zA-Z0-9_]+[`"']?)?)\s*\(([\s\S]*?)\)(?:;|\s*ENGINE|\s*WITHOUT|\s*$)/gi;
  let tableMatch: RegExpExecArray | null;

  while ((tableMatch = createTableRegex.exec(cleanSql)) !== null) {
    const rawTableName = tableMatch[1].replace(/[`"']/g, '').trim();
    const body = tableMatch[2].trim();

    const columns: SchemaColumn[] = [];
    const lines = splitSqlColumns(body);

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const upper = line.toUpperCase();

      // Check table-level PRIMARY KEY (col1, col2)
      if (upper.startsWith('PRIMARY KEY') || upper.startsWith('CONSTRAINT') && upper.includes('PRIMARY KEY')) {
        const pkColsMatch = line.match(/\(([^)]+)\)/);
        if (pkColsMatch) {
          const pkCols = pkColsMatch[1].split(',').map((c) => c.replace(/[`"']/g, '').trim());
          for (const col of columns) {
            if (pkCols.includes(col.name)) {
              col.isPrimaryKey = true;
            }
          }
        }
        continue;
      }

      // Check table-level FOREIGN KEY (col) REFERENCES otherTable(otherCol) [ON DELETE ...]
      if (upper.startsWith('FOREIGN KEY') || (upper.startsWith('CONSTRAINT') && upper.includes('FOREIGN KEY'))) {
        const fkMatch = line.match(/FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([`"']?[a-zA-Z0-9_.]+[`"']?)\s*\(([^)]+)\)(?:\s+ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION))?/i);
        if (fkMatch) {
          const fkCol = fkMatch[1].replace(/[`"']/g, '').trim();
          const targetTable = fkMatch[2].replace(/[`"']/g, '').trim();
          const targetCol = fkMatch[3].replace(/[`"']/g, '').trim();
          const onDelete = fkMatch[4]?.toUpperCase().replace(/\s+/g, ' ') as SchemaRelationship['onDelete'];

          const foundCol = columns.find((c) => c.name === fkCol);
          if (foundCol) {
            foundCol.isForeignKey = true;
            foundCol.references = { table: targetTable, column: targetCol };
          }

          relationships.push({
            id: `${rawTableName}_${fkCol}_${targetTable}_${targetCol}`,
            fromTable: rawTableName,
            fromColumn: fkCol,
            toTable: targetTable,
            toColumn: targetCol,
            cardinality: foundCol?.isUnique ? 'one-to-one' : 'many-to-one',
            fromMandatory: !foundCol?.isNullable,
            toMandatory: true,
            ...(onDelete ? { onDelete } : {}),
          });
        }
        continue;
      }

      // Check table-level UNIQUE (col)
      if (upper.startsWith('UNIQUE') || (upper.startsWith('CONSTRAINT') && upper.includes('UNIQUE'))) {
        const uqColsMatch = line.match(/\(([^)]+)\)/);
        if (uqColsMatch) {
          const uqCols = uqColsMatch[1].split(',').map((c) => c.replace(/[`"']/g, '').trim());
          for (const col of columns) {
            if (uqCols.includes(col.name)) {
              col.isUnique = true;
            }
          }
        }
        continue;
      }

      // Column definition: [name] [type] [constraints...]
      const colTokens = line.split(/\s+/);
      if (colTokens.length < 2) continue;

      const colName = colTokens[0].replace(/[`"']/g, '');
      const colType = colTokens[1];
      const rest = line.substring(colTokens[0].length + colTokens[1].length + 1);
      const restUpper = rest.toUpperCase();

      const isPk = restUpper.includes('PRIMARY KEY');
      const isUq = restUpper.includes('UNIQUE');
      const isNotNull = restUpper.includes('NOT NULL');

      let defaultValue: string | undefined;
      const defaultMatch = rest.match(/DEFAULT\s+([^,]+)/i);
      if (defaultMatch) {
        defaultValue = defaultMatch[1].trim();
      }

      let references: { table: string; column: string } | undefined;
      const inlineRefMatch = rest.match(/REFERENCES\s+([`"']?[a-zA-Z0-9_.]+[`"']?)\s*(?:\(([^)]+)\))?(?:\s+ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION))?/i);
      if (inlineRefMatch) {
        const targetTable = inlineRefMatch[1].replace(/[`"']/g, '').trim();
        const targetCol = (inlineRefMatch[2] || 'id').replace(/[`"']/g, '').trim();
        const onDelete = inlineRefMatch[3]?.toUpperCase().replace(/\s+/g, ' ') as SchemaRelationship['onDelete'];
        references = { table: targetTable, column: targetCol };

        relationships.push({
          id: `${rawTableName}_${colName}_${targetTable}_${targetCol}`,
          fromTable: rawTableName,
          fromColumn: colName,
          toTable: targetTable,
          toColumn: targetCol,
          cardinality: isUq ? 'one-to-one' : 'many-to-one',
          fromMandatory: isNotNull,
          toMandatory: true,
          ...(onDelete ? { onDelete } : {}),
        });
      }

      columns.push({
        name: colName,
        type: colType,
        isPrimaryKey: isPk,
        isForeignKey: Boolean(references),
        isUnique: isUq,
        isNullable: !isNotNull && !isPk,
        defaultValue,
        references,
      });
    }

    tables.push({
      name: rawTableName,
      columns,
      indexes: [],
    });
  }

  // Also parse standalone ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY ... [ON DELETE ...]
  const alterFkRegex = /ALTER\s+TABLE\s+([`"']?[a-zA-Z0-9_.]+[`"']?)\s+ADD\s+(?:CONSTRAINT\s+[`"']?[a-zA-Z0-9_]+[`"']?\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([`"']?[a-zA-Z0-9_.]+[`"']?)\s*\(([^)]+)\)(?:\s+ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION))?/gi;
  let alterMatch: RegExpExecArray | null;
  while ((alterMatch = alterFkRegex.exec(cleanSql)) !== null) {
    const fromT = alterMatch[1].replace(/[`"']/g, '').trim();
    const fromC = alterMatch[2].replace(/[`"']/g, '').trim();
    const toT = alterMatch[3].replace(/[`"']/g, '').trim();
    const toC = alterMatch[4].replace(/[`"']/g, '').trim();
    const onDelete = alterMatch[5]?.toUpperCase().replace(/\s+/g, ' ') as SchemaRelationship['onDelete'];

    const tObj = tables.find((t) => t.name === fromT);
    let isUq = false;
    let isMandatory = true;
    if (tObj) {
      const cObj = tObj.columns.find((c) => c.name === fromC);
      if (cObj) {
        cObj.isForeignKey = true;
        cObj.references = { table: toT, column: toC };
        isUq = Boolean(cObj.isUnique);
        isMandatory = !cObj.isNullable;
      }
    }

    const relId = `${fromT}_${fromC}_${toT}_${toC}`;
    if (!relationships.some((r) => r.id === relId)) {
      relationships.push({
        id: relId,
        fromTable: fromT,
        fromColumn: fromC,
        toTable: toT,
        toColumn: toC,
        cardinality: isUq ? 'one-to-one' : 'many-to-one',
        fromMandatory: isMandatory,
        toMandatory: true,
        ...(onDelete ? { onDelete } : {}),
      });
    }
  }

  // Parse CREATE [UNIQUE] INDEX idx_name ON table_name (col1, col2)
  const indexRegex = /CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"']?[a-zA-Z0-9_]+[`"']?)\s+ON\s+([`"']?[a-zA-Z0-9_.]+[`"']?)\s*\(([^)]+)\)/gi;
  let idxMatch: RegExpExecArray | null;
  while ((idxMatch = indexRegex.exec(cleanSql)) !== null) {
    const isUnique = Boolean(idxMatch[1]);
    const idxName = idxMatch[2].replace(/[`"']/g, '').trim();
    const tblName = idxMatch[3].replace(/[`"']/g, '').trim();
    const cols = idxMatch[4]
      .split(',')
      .map((c) => c.replace(/[`"']/g, '').trim().split(/\s+/)[0])
      .filter(Boolean);
    const tbl = tables.find((t) => t.name.toLowerCase() === tblName.toLowerCase());
    if (tbl && cols.length > 0) {
      if (!tbl.indexes) tbl.indexes = [];
      tbl.indexes.push({ name: idxName, columns: cols, unique: isUnique });
      if (isUnique && cols.length === 1) {
        const col = tbl.columns.find((c) => c.name === cols[0]);
        if (col) col.isUnique = true;
      }
    }
  }

  return {
    dialect,
    tables,
    relationships,
    ...(enums.length > 0 ? { enums } : {}),
  };
}

function splitSqlColumns(body: string): string[] {
  const result: string[] = [];
  let current = '';
  let parenDepth = 0;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth--;

    if (ch === ',' && parenDepth === 0) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  if (current.trim()) {
    result.push(current.trim());
  }

  return result;
}

// ==========================================
// 2. PRISMA SCHEMA PARSER
// ==========================================

export function parsePrismaSchema(prismaCode: string): SchemaDocument {
  const tables: SchemaTable[] = [];
  const relationships: SchemaRelationship[] = [];
  const enums: SchemaEnum[] = [];

  const enumRegex = /\benum\s+([a-zA-Z0-9_]+)\s*\{([\s\S]*?)\}/g;
  let enumMatch: RegExpExecArray | null;
  while ((enumMatch = enumRegex.exec(prismaCode)) !== null) {
    const values = enumMatch[2]
      .split('\n')
      .map((l) => l.replace(/\/\/.*$/, '').trim())
      .filter(Boolean);
    if (values.length > 0) enums.push({ name: enumMatch[1], values });
  }

  const providerMatch = prismaCode.match(/provider\s*=\s*"(postgresql|mysql|sqlite)"/i);
  const dialect = (providerMatch?.[1]?.toLowerCase() as SchemaDocument['dialect']) || 'postgresql';

  const modelRegex = /model\s+([a-zA-Z0-9_]+)\s*\{([\s\S]*?)\}/g;
  let modelMatch: RegExpExecArray | null;

  while ((modelMatch = modelRegex.exec(prismaCode)) !== null) {
    const modelName = modelMatch[1];
    const body = modelMatch[2];
    const columns: SchemaColumn[] = [];
    const indexes: SchemaIndex[] = [];

    const lines = body.split('\n');
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('//')) continue;

      if (line.startsWith('@@id(')) {
        const m = line.match(/@@id\s*\(\s*\[([^\]]+)\]/);
        if (m) {
          const pkCols = m[1].split(',').map((c) => c.trim());
          for (const col of columns) {
            if (pkCols.includes(col.name)) col.isPrimaryKey = true;
          }
        }
        continue;
      }
      if (line.startsWith('@@index(') || line.startsWith('@@unique(')) {
        const isUnique = line.startsWith('@@unique(');
        const m = line.match(/@@(?:index|unique)\s*\(\s*\[([^\]]+)\]/);
        if (m) {
          const cols = m[1].split(',').map((c) => c.trim()).filter(Boolean);
          if (cols.length > 0) {
            indexes.push({
              name: `${isUnique ? 'uq' : 'idx'}_${modelName}_${cols.join('_')}`,
              columns: cols,
              unique: isUnique,
            });
          }
        }
        continue;
      }
      if (line.startsWith('@@')) continue;

      const tokens = line.split(/\s+/);
      if (tokens.length < 2) continue;

      const colName = tokens[0];
      const rawType = tokens[1];
      const isNullable = rawType.endsWith('?');
      const baseType = rawType.replace('?', '').replace('[]', '');

      const isPk = line.includes('@id');
      const isUnique = line.includes('@unique');

      let defaultValue: string | undefined;
      const defMatch = line.match(/@default\(([^)]+)\)/);
      if (defMatch) {
        defaultValue = defMatch[1];
      }

      // Check relation attribute: @relation(fields: [userId], references: [id], onDelete: Cascade)
      const relMatch = line.match(/@relation\s*\(([^)]+)\)/);
      if (relMatch) {
        const relParams = relMatch[1];
        const fieldsMatch = relParams.match(/fields:\s*\[([^\]]+)\]/);
        const refsMatch = relParams.match(/references:\s*\[([^\]]+)\]/);
        const delMatch = relParams.match(/onDelete:\s*(Cascade|SetNull|Restrict|NoAction)/i);
        let onDelete: SchemaRelationship['onDelete'];
        if (delMatch) {
          const d = delMatch[1].toLowerCase();
          onDelete = d === 'cascade' ? 'CASCADE' : d === 'setnull' ? 'SET NULL' : d === 'restrict' ? 'RESTRICT' : 'NO ACTION';
        }

        if (fieldsMatch && refsMatch) {
          const fkField = fieldsMatch[1].split(',')[0].trim();
          const targetCol = refsMatch[1].split(',')[0].trim();
          const targetModel = baseType;

          relationships.push({
            id: `${modelName}_${fkField}_${targetModel}_${targetCol}`,
            fromTable: modelName,
            fromColumn: fkField,
            toTable: targetModel,
            toColumn: targetCol,
            cardinality: isUnique ? 'one-to-one' : 'many-to-one',
            fromMandatory: !isNullable,
            toMandatory: true,
            ...(onDelete ? { onDelete } : {}),
          });

          const colObj = columns.find((c) => c.name === fkField);
          if (colObj) {
            colObj.isForeignKey = true;
            colObj.references = { table: targetModel, column: targetCol };
          }
        }
        continue;
      }

      if (rawType.endsWith('[]')) {
        continue;
      }

      columns.push({
        name: colName,
        type: baseType,
        isPrimaryKey: isPk,
        isUnique,
        isNullable,
        defaultValue,
      });
    }

    tables.push({
      name: modelName,
      columns,
      ...(indexes.length > 0 ? { indexes } : {}),
    });
  }

  for (const rel of relationships) {
    const t = tables.find((tb) => tb.name === rel.fromTable);
    if (t) {
      const c = t.columns.find((col) => col.name === rel.fromColumn);
      if (c) {
        c.isForeignKey = true;
        c.references = { table: rel.toTable, column: rel.toColumn };
      }
    }
  }

  return {
    dialect,
    tables,
    relationships,
    ...(enums.length > 0 ? { enums } : {}),
  };
}

// ==========================================
// 3. ERASER ERD DSL PARSER
// ==========================================

export function parseEraserErdDsl(dsl: string): SchemaDocument {
  const tables: SchemaTable[] = [];
  const relationships: SchemaRelationship[] = [];

  const lines = dsl.split('\n');
  let currentTable: SchemaTable | null = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.startsWith('//') || rawLine.startsWith('#')) continue;

    // Check relationship line: users.team_id > teams.id [label: "belongs to"]
    const relMatch = rawLine.match(/^([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\s*([><\-=]+)\s*([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)(?:\s*\[(.*)\])?$/);
    if (relMatch) {
      const fromT = relMatch[1];
      const fromC = relMatch[2];
      const op = relMatch[3];
      const toT = relMatch[4];
      const toC = relMatch[5];
      const meta = relMatch[6] || '';

      let cardinality: Cardinality = 'many-to-one';
      if (op === '<>' || op === '--') cardinality = 'one-to-one';
      else if (op === '<') cardinality = 'one-to-many';
      else if (op === '>') cardinality = 'many-to-one';

      relationships.push({
        id: `${fromT}_${fromC}_${toT}_${toC}`,
        fromTable: fromT,
        fromColumn: fromC,
        toTable: toT,
        toColumn: toC,
        cardinality,
        fromMandatory: true,
        toMandatory: true,
        name: meta.includes('label:') ? meta.split('label:')[1].split(']')[0].replace(/['"]/g, '').trim() : undefined,
      });
      continue;
    }

    // Check table start: users [icon: user] {
    const tableStartMatch = rawLine.match(/^([a-zA-Z0-9_]+)(?:\s*\[(.*)\])?\s*\{$/);
    if (tableStartMatch) {
      currentTable = {
        name: tableStartMatch[1],
        columns: [],
      };
      continue;
    }

    // Check table end: }
    if (rawLine === '}' && currentTable) {
      tables.push(currentTable);
      currentTable = null;
      continue;
    }

    // Inside table: id int pk unique
    if (currentTable) {
      const tokens = rawLine.split(/\s+/);
      if (tokens.length >= 2) {
        const colName = tokens[0];
        const colType = tokens[1];
        const tags = tokens.slice(2).map((t) => t.toLowerCase());

        currentTable.columns.push({
          name: colName,
          type: colType,
          isPrimaryKey: tags.includes('pk'),
          isForeignKey: tags.includes('fk'),
          isUnique: tags.includes('unique') || tags.includes('uq'),
          isNullable: tags.includes('null') || tags.includes('nullable'),
        });
      }
    }
  }

  if (currentTable) {
    tables.push(currentTable);
  }

  return {
    dialect: 'postgresql',
    tables,
    relationships,
  };
}

// ==========================================
// 4. CODE GENERATORS (SQL, PRISMA, DRIZZLE, ERASER, MERMAID, DBML)
// ==========================================

function pluralizeFieldName(raw: string): string {
  const lower = raw.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'items';
  if (lower.endsWith('s')) return lower;
  if (lower.endsWith('y') && lower.length > 1 && !/[aeiou]y$/.test(lower)) {
    return `${lower.slice(0, -1)}ies`;
  }
  return `${lower}s`;
}

function singularizeFieldName(raw: string): string {
  const lower = raw.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'item';
  if (lower.endsWith('ies') && lower.length > 3) return `${lower.slice(0, -3)}y`;
  if (lower.endsWith('ses') && lower.length > 3) return lower.slice(0, -2);
  if (lower.endsWith('s') && lower.length > 2 && !lower.endsWith('ss')) return lower.slice(0, -1);
  return lower;
}

function toSafeJsVarName(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^[0-9]+/, '_$&');
  return (clean || 'table').charAt(0).toLowerCase() + (clean || 'table').slice(1);
}

function deduplicateSchemaTables(tables: SchemaTable[]): SchemaTable[] {
  const byName = new Map<string, SchemaTable>();
  for (const t of tables) {
    const key = t.name.trim();
    if (!key) continue;
    const existing = byName.get(key.toLowerCase());
    if (!existing) {
      byName.set(key.toLowerCase(), {
        ...t,
        name: key,
        columns: [...t.columns],
      });
    } else {
      const seenCols = new Set(existing.columns.map((c) => c.name.toLowerCase()));
      for (const col of t.columns) {
        if (!seenCols.has(col.name.toLowerCase())) {
          seenCols.add(col.name.toLowerCase());
          existing.columns.push(col);
        }
      }
    }
  }
  return Array.from(byName.values());
}

interface NormalizedRelation {
  childTable: string;
  fkColumn: string;
  parentTable: string;
  pkColumn: string;
  isOneToOne: boolean;
  isManyToMany: boolean;
  onDelete?: SchemaRelationship['onDelete'];
  name?: string;
}

function resolveParentChildRelation(
  rel: SchemaRelationship,
  tableByName: Map<string, SchemaTable>
): NormalizedRelation {
  const fromTbl = tableByName.get(rel.fromTable.toLowerCase());
  const toTbl = tableByName.get(rel.toTable.toLowerCase());

  const findPk = (t: SchemaTable | undefined, fallback: string) =>
    t?.columns.find((c) => c.isPrimaryKey)?.name || fallback || 'id';

  const findFk = (t: SchemaTable | undefined, targetName: string, fallback: string) => {
    if (!t) return fallback || 'id';
    const cleanTarget = targetName.includes('.') ? targetName.split('.').pop()! : targetName;
    const root = singularizeFieldName(cleanTarget);
    const fkCols = t.columns.filter((c) => c.isForeignKey);
    const exactMatch =
      fkCols.find(
        (c) =>
          c.references?.table.toLowerCase() === targetName.toLowerCase() ||
          c.name.toLowerCase() === `${root}_id` ||
          c.name.toLowerCase() === `${root}id` ||
          c.name.toLowerCase() === `${cleanTarget.toLowerCase()}_id`
      ) ||
      fkCols.find((c) => c.name.toLowerCase().includes(root));
    if (exactMatch) return exactMatch.name;
    if (fallback && fallback.toLowerCase() !== 'id') return fallback;
    return fkCols[0]?.name || `${root}_id`;
  };

  if (rel.cardinality === 'many-to-many') {
    return {
      childTable: rel.fromTable,
      fkColumn: rel.fromColumn,
      parentTable: rel.toTable,
      pkColumn: rel.toColumn,
      isOneToOne: false,
      isManyToMany: true,
      onDelete: rel.onDelete,
      name: rel.name,
    };
  }

  // one-to-many: fromTable = Parent (1), toTable = Child (N holding FK)
  if (rel.cardinality === 'one-to-many') {
    const pkCol = rel.fromColumn && rel.fromColumn !== 'id'
      ? rel.fromColumn
      : findPk(fromTbl, rel.fromColumn || 'id');
    const fkCol = findFk(toTbl, rel.fromTable, rel.toColumn);
    return {
      childTable: rel.toTable,
      fkColumn: fkCol,
      parentTable: rel.fromTable,
      pkColumn: pkCol,
      isOneToOne: false,
      isManyToMany: false,
      onDelete: rel.onDelete,
      name: rel.name,
    };
  }

  // many-to-one or one-to-one
  if (rel.cardinality === 'one-to-one') {
    const fromHasFk = Boolean(
      fromTbl?.columns.some((c) => c.name === rel.fromColumn && c.isForeignKey)
    );
    const toHasFk = Boolean(
      toTbl?.columns.some((c) => c.name === rel.toColumn && c.isForeignKey)
    );
    if (toHasFk && !fromHasFk) {
      return {
        childTable: rel.toTable,
        fkColumn: findFk(toTbl, rel.fromTable, rel.toColumn),
        parentTable: rel.fromTable,
        pkColumn: findPk(fromTbl, rel.fromColumn || 'id'),
        isOneToOne: true,
        isManyToMany: false,
        onDelete: rel.onDelete,
        name: rel.name,
      };
    }
  }

  // Default many-to-one: fromTable = Child (N holding FK), toTable = Parent (1)
  return {
    childTable: rel.fromTable,
    fkColumn: findFk(fromTbl, rel.toTable, rel.fromColumn),
    parentTable: rel.toTable,
    pkColumn: findPk(toTbl, rel.toColumn || 'id'),
    isOneToOne: rel.cardinality === 'one-to-one',
    isManyToMany: false,
    onDelete: rel.onDelete,
    name: rel.name,
  };
}

export function generateSqlDdl(doc: SchemaDocument, targetDialect?: 'postgresql' | 'mysql' | 'sqlite'): string {
  const dialect = targetDialect || doc.dialect;
  const statements: string[] = [];
  const tables = deduplicateSchemaTables(doc.tables);
  const tableByName = new Map(tables.map((t) => [t.name.toLowerCase(), t]));

  if (doc.enums && doc.enums.length > 0 && dialect === 'postgresql') {
    for (const en of doc.enums) {
      statements.push(`CREATE TYPE "${en.name}" AS ENUM (${en.values.map((v) => `'${v}'`).join(', ')});`);
    }
  }

  for (const table of tables) {
    const colLines: string[] = [];
    const pkCols: string[] = [];

    for (const col of table.columns) {
      const typeStr = mapColumnTypeToDialect(col.type, dialect);
      let modifiers = '';

      if (col.isPrimaryKey) {
        if (dialect === 'sqlite') {
          modifiers += ' PRIMARY KEY';
        } else {
          pkCols.push(col.name);
        }
      }

      if (!col.isNullable && !col.isPrimaryKey) {
        modifiers += ' NOT NULL';
      }

      if (col.isUnique && !col.isPrimaryKey) {
        modifiers += ' UNIQUE';
      }

      if (col.defaultValue !== undefined) {
        modifiers += ` DEFAULT ${col.defaultValue}`;
      }

      colLines.push(`  "${col.name}" ${typeStr}${modifiers}`);
    }

    if (dialect !== 'sqlite' && pkCols.length > 0) {
      colLines.push(`  PRIMARY KEY ("${pkCols.join('", "')}")`);
    }

    statements.push(`CREATE TABLE "${table.name}" (\n${colLines.join(',\n')}\n);`);

    if (table.indexes && table.indexes.length > 0) {
      for (const idx of table.indexes) {
        const uq = idx.unique ? 'UNIQUE ' : '';
        statements.push(
          `CREATE ${uq}INDEX "${idx.name}" ON "${table.name}" ("${idx.columns.join('", "')}");`
        );
      }
    }
  }

  // Add foreign key constraints (normalized from child FK -> parent PK)
  if (doc.relationships.length > 0) {
    statements.push('-- Foreign Key Constraints');
    const seenConstraints = new Set<string>();
    for (const rawRel of doc.relationships) {
      const rel = resolveParentChildRelation(rawRel, tableByName);
      if (rel.isManyToMany) {
        statements.push(`-- Many-to-many relation: "${rel.childTable}" <-> "${rel.parentTable}" (requires junction table)`);
        continue;
      }
      const constraintName = `fk_${rel.childTable.replace(/\./g, '_')}_${rel.fkColumn}`;
      if (seenConstraints.has(constraintName)) continue;
      seenConstraints.add(constraintName);
      const onDeleteClause = rel.onDelete ? ` ON DELETE ${rel.onDelete}` : ' ON DELETE CASCADE';
      if (dialect === 'sqlite') {
        statements.push(
          `-- SQLite foreign key: "${rel.childTable}"("${rel.fkColumn}") REFERENCES "${rel.parentTable}"("${rel.pkColumn}")${onDeleteClause}`
        );
      } else {
        statements.push(
          `ALTER TABLE "${rel.childTable}" ADD CONSTRAINT "${constraintName}" FOREIGN KEY ("${rel.fkColumn}") REFERENCES "${rel.parentTable}" ("${rel.pkColumn}")${onDeleteClause};`
        );
      }
    }
  }

  return statements.join('\n\n');
}

export function generatePrismaSchema(doc: SchemaDocument, targetDialect?: 'postgresql' | 'mysql' | 'sqlite'): string {
  const parts: string[] = [];
  const tables = deduplicateSchemaTables(doc.tables);
  const tableByName = new Map(tables.map((t) => [t.name.toLowerCase(), t]));
  const normalizedRels = doc.relationships.map((r) => resolveParentChildRelation(r, tableByName));
  const dialect = targetDialect || doc.dialect;

  parts.push(`datasource db {
  provider = "${dialect === 'mysql' ? 'mysql' : dialect === 'sqlite' ? 'sqlite' : 'postgresql'}"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}`);

  if (doc.enums && doc.enums.length > 0) {
    for (const en of doc.enums) {
      parts.push(`enum ${en.name} {\n${en.values.map((v) => `  ${v}`).join('\n')}\n}`);
    }
  }

  // Count how many FK relations exist per (child, parent) pair to disambiguate multi-FK edges
  const pairCount = new Map<string, number>();
  for (const rel of normalizedRels) {
    if (rel.isManyToMany) continue;
    const key = `${rel.childTable.toLowerCase()}->${rel.parentTable.toLowerCase()}`;
    pairCount.set(key, (pairCount.get(key) || 0) + 1);
  }

  const formatOnDelete = (onDelete?: SchemaRelationship['onDelete']) => {
    if (!onDelete) return '';
    const map: Record<NonNullable<SchemaRelationship['onDelete']>, string> = {
      CASCADE: 'Cascade',
      'SET NULL': 'SetNull',
      RESTRICT: 'Restrict',
      'NO ACTION': 'NoAction',
    };
    return `, onDelete: ${map[onDelete]}`;
  };

  for (const table of tables) {
    const fields: string[] = [];
    const modelAttrs: string[] = [];
    const usedFieldNames = new Set(table.columns.map((c) => c.name));
    const seenRelationKeys = new Set<string>();
    const pkCols = table.columns.filter((c) => c.isPrimaryKey);
    const hasCompositePk = pkCols.length > 1;

    for (const col of table.columns) {
      const prismaType = mapColumnTypeToPrisma(col.type);
      const optionalSuffix = col.isNullable ? '?' : '';
      let attrs = '';

      if (col.isPrimaryKey && !hasCompositePk) {
        attrs += ' @id';
        if (col.type.toLowerCase().includes('serial') || col.type.toLowerCase().includes('int')) {
          attrs += ' @default(autoincrement())';
        } else if (col.type.toLowerCase().includes('uuid')) {
          attrs += ' @default(uuid())';
        }
      }

      if (col.isUnique && !col.isPrimaryKey) {
        attrs += ' @unique';
      }

      if (col.defaultValue && !attrs.includes('@default')) {
        attrs += ` @default(${col.defaultValue})`;
      }

      fields.push(`  ${col.name.padEnd(16)} ${prismaType}${optionalSuffix}${attrs}`);
    }

    // Child side: emits @relation(fields: [fkColumn], references: [pkColumn])
    for (const rel of normalizedRels) {
      if (rel.childTable.toLowerCase() !== table.name.toLowerCase()) continue;
      if (rel.isManyToMany) {
        const listField = pluralizeFieldName(rel.parentTable);
        if (!usedFieldNames.has(listField)) {
          usedFieldNames.add(listField);
          fields.push(`  ${listField.padEnd(16)} ${rel.parentTable}[]`);
        }
        continue;
      }
      // Ensure FK column exists if table was linked only visually without column row
      let fkColObj = table.columns.find((c) => c.name.toLowerCase() === rel.fkColumn.toLowerCase());
      if (!usedFieldNames.has(rel.fkColumn)) {
        usedFieldNames.add(rel.fkColumn);
        const parentTbl = tableByName.get(rel.parentTable.toLowerCase());
        const pkType = parentTbl?.columns.find((c) => c.name === rel.pkColumn)?.type || 'Int';
        fields.push(`  ${rel.fkColumn.padEnd(16)} ${mapColumnTypeToPrisma(pkType)}`);
      }
      const dedupKey = `out:${rel.fkColumn}:${rel.parentTable}:${rel.pkColumn}`;
      if (seenRelationKeys.has(dedupKey)) continue;
      seenRelationKeys.add(dedupKey);

      const pairKey = `${rel.childTable.toLowerCase()}->${rel.parentTable.toLowerCase()}`;
      const needsDisambig = (pairCount.get(pairKey) || 0) > 1;
      const disambigName = needsDisambig ? `${rel.childTable}_${rel.fkColumn}` : null;
      const fkRoot = rel.fkColumn.replace(/_?id$/i, '');

      let relFieldName = needsDisambig && fkRoot
        ? fkRoot
        : singularizeFieldName(rel.parentTable);
      if (usedFieldNames.has(relFieldName)) {
        relFieldName = `${relFieldName}_ref`;
      }
      let suffix = 2;
      while (usedFieldNames.has(relFieldName)) {
        relFieldName = `${singularizeFieldName(rel.parentTable)}_${suffix++}`;
      }
      usedFieldNames.add(relFieldName);

      const isOptional = Boolean(fkColObj?.isNullable);
      const relationNamePrefix = disambigName ? `"${disambigName}", ` : '';
      const delAttr = formatOnDelete(rel.onDelete);

      fields.push(
        `  ${relFieldName.padEnd(16)} ${rel.parentTable}${isOptional ? '?' : ''} @relation(${relationNamePrefix}fields: [${rel.fkColumn}], references: [${rel.pkColumn}]${delAttr})`
      );
    }

    // Parent side: emits reverse list relation (or optional singular for 1:1) with matching disambiguation name
    for (const rel of normalizedRels) {
      if (rel.parentTable.toLowerCase() !== table.name.toLowerCase()) continue;
      const dedupKey = `in:${rel.childTable}:${rel.fkColumn}`;
      if (seenRelationKeys.has(dedupKey)) continue;
      seenRelationKeys.add(dedupKey);

      const pairKey = `${rel.childTable.toLowerCase()}->${rel.parentTable.toLowerCase()}`;
      const needsDisambig = (pairCount.get(pairKey) || 0) > 1;
      const disambigName = needsDisambig ? `${rel.childTable}_${rel.fkColumn}` : null;
      const fkRoot = rel.fkColumn.replace(/_?id$/i, '');

      let backFieldName = rel.isOneToOne
        ? singularizeFieldName(rel.childTable)
        : pluralizeFieldName(rel.childTable);
      if (needsDisambig && fkRoot) {
        backFieldName = `${backFieldName}_${fkRoot}`;
      }
      if (usedFieldNames.has(backFieldName)) {
        backFieldName = `${backFieldName}_rel`;
      }
      let suffix = 2;
      while (usedFieldNames.has(backFieldName)) {
        backFieldName = `${pluralizeFieldName(rel.childTable)}_${suffix++}`;
      }
      usedFieldNames.add(backFieldName);

      const relAttr = disambigName ? ` @relation("${disambigName}")` : '';
      fields.push(
        `  ${backFieldName.padEnd(16)} ${rel.childTable}${rel.isOneToOne ? '?' : '[]'}${relAttr}`
      );
    }

    if (hasCompositePk) {
      modelAttrs.push(`  @@id([${pkCols.map((c) => c.name).join(', ')}])`);
    }
    if (table.indexes && table.indexes.length > 0) {
      for (const idx of table.indexes) {
        const attrFn = idx.unique ? '@@unique' : '@@index';
        modelAttrs.push(`  ${attrFn}([${idx.columns.join(', ')}])`);
      }
    }

    const bodyLines = [...fields, ...modelAttrs];
    const cleanModelName = table.name.includes('.') ? table.name.split('.').pop()! : table.name;
    parts.push(`model ${cleanModelName} {\n${bodyLines.join('\n')}\n}`);
  }

  return parts.join('\n\n');
}

export function generateDrizzleSchema(doc: SchemaDocument, dialect: 'postgresql' | 'mysql' | 'sqlite' = 'postgresql'): string {
  const imports: Set<string> = new Set();
  const tableDefinitions: string[] = [];
  const rawTables = deduplicateSchemaTables(doc.tables);
  const tableByName = new Map(rawTables.map((t) => [t.name.toLowerCase(), t]));
  const normalizedRels = doc.relationships.map((r) => resolveParentChildRelation(r, tableByName));

  // Order parents before children so `.references(() => parent.id)` has valid TS declaration order
  const orderedTables: SchemaTable[] = [];
  const placed = new Set<string>();
  const depsOf = new Map<string, Set<string>>();
  for (const t of rawTables) {
    depsOf.set(t.name.toLowerCase(), new Set());
  }
  for (const rel of normalizedRels) {
    if (!rel.isManyToMany && rel.childTable.toLowerCase() !== rel.parentTable.toLowerCase()) {
      depsOf.get(rel.childTable.toLowerCase())?.add(rel.parentTable.toLowerCase());
    }
  }
  const visit = (t: SchemaTable, stack: Set<string>) => {
    const key = t.name.toLowerCase();
    if (placed.has(key) || stack.has(key)) return;
    stack.add(key);
    for (const depKey of depsOf.get(key) || []) {
      const depTbl = tableByName.get(depKey);
      if (depTbl) visit(depTbl, stack);
    }
    stack.delete(key);
    placed.add(key);
    orderedTables.push(t);
  };
  for (const t of rawTables) {
    visit(t, new Set());
  }

  if (dialect === 'postgresql') {
    imports.add('pgTable');
  } else if (dialect === 'mysql') {
    imports.add('mysqlTable');
  } else {
    imports.add('sqliteTable');
  }

  const enumDefs: string[] = [];
  const enumVarByName = new Map<string, string>();
  if (dialect === 'postgresql' && doc.enums && doc.enums.length > 0) {
    imports.add('pgEnum');
    for (const en of doc.enums) {
      const evar = `${toSafeJsVarName(en.name)}Enum`;
      enumVarByName.set(en.name.toLowerCase(), evar);
      enumDefs.push(`export const ${evar} = pgEnum('${en.name}', [${en.values.map((v) => `'${v}'`).join(', ')}]);`);
    }
  }

  for (const table of orderedTables) {
    const colLines: string[] = [];
    const childRels = normalizedRels.filter(
      (r) => !r.isManyToMany && r.childTable.toLowerCase() === table.name.toLowerCase()
    );

    for (const col of table.columns) {
      const cName = col.name;
      const lowerType = col.type.toLowerCase();
      let colDef = '';

      if (dialect === 'postgresql') {
        const matchedEnumVar = enumVarByName.get(lowerType);
        if (matchedEnumVar) {
          colDef = `${matchedEnumVar}('${cName}')`;
        } else if (lowerType.includes('uuid')) {
          imports.add('uuid');
          colDef = `uuid('${cName}')`;
          if (col.isPrimaryKey) colDef += '.defaultRandom().primaryKey()';
        } else if (lowerType.includes('serial') || (col.isPrimaryKey && !lowerType.includes('varchar') && !lowerType.includes('text') && !lowerType.includes('int'))) {
          imports.add('serial');
          colDef = col.isPrimaryKey ? `serial('${cName}').primaryKey()` : `serial('${cName}')`;
        } else if (lowerType.includes('bigint')) {
          imports.add('bigint');
          colDef = `bigint('${cName}', { mode: 'number' })`;
          if (col.isPrimaryKey) colDef += '.primaryKey()';
        } else if (lowerType.includes('int')) {
          imports.add('integer');
          colDef = `integer('${cName}')`;
          if (col.isPrimaryKey) colDef += '.primaryKey()';
        } else if (lowerType.includes('bool')) {
          imports.add('boolean');
          colDef = `boolean('${cName}')`;
        } else if (lowerType.includes('time') || lowerType.includes('date')) {
          imports.add('timestamp');
          colDef = `timestamp('${cName}')`;
        } else if (lowerType.includes('json')) {
          imports.add('jsonb');
          colDef = `jsonb('${cName}')`;
        } else if (lowerType.includes('varchar')) {
          imports.add('varchar');
          const lenMatch = lowerType.match(/varchar\s*\((\d+)\)/);
          const len = lenMatch ? lenMatch[1] : '255';
          colDef = `varchar('${cName}', { length: ${len} })`;
          if (col.isPrimaryKey) colDef += '.primaryKey()';
        } else {
          imports.add('text');
          colDef = `text('${cName}')`;
          if (col.isPrimaryKey) colDef += '.primaryKey()';
        }
      } else if (dialect === 'mysql') {
        if (lowerType.includes('serial')) {
          imports.add('serial');
          colDef = col.isPrimaryKey ? `serial('${cName}').primaryKey()` : `serial('${cName}')`;
        } else if (lowerType.includes('uuid')) {
          imports.add('varchar');
          colDef = `varchar('${cName}', { length: 36 })`;
          if (col.isPrimaryKey) colDef += '.primaryKey()';
        } else if (lowerType.includes('int')) {
          imports.add('int');
          colDef = `int('${cName}')`;
          if (col.isPrimaryKey) colDef += '.autoincrement().primaryKey()';
        } else if (lowerType.includes('bool')) {
          imports.add('boolean');
          colDef = `boolean('${cName}')`;
        } else if (lowerType.includes('time') || lowerType.includes('date')) {
          imports.add('timestamp');
          colDef = `timestamp('${cName}')`;
        } else if (lowerType.includes('json')) {
          imports.add('json');
          colDef = `json('${cName}')`;
        } else if (lowerType.includes('text')) {
          imports.add('text');
          colDef = `text('${cName}')`;
        } else {
          imports.add('varchar');
          const lenMatch = lowerType.match(/varchar\s*\((\d+)\)/);
          const len = lenMatch ? lenMatch[1] : '255';
          colDef = `varchar('${cName}', { length: ${len} })`;
          if (col.isPrimaryKey) colDef += '.primaryKey()';
        }
      } else {
        // sqlite
        if (lowerType.includes('int') || lowerType.includes('serial')) {
          imports.add('integer');
          colDef = `integer('${cName}')`;
          if (col.isPrimaryKey) colDef += '.primaryKey({ autoIncrement: true })';
        } else if (lowerType.includes('bool')) {
          imports.add('integer');
          colDef = `integer('${cName}', { mode: 'boolean' })`;
        } else if (lowerType.includes('time') || lowerType.includes('date')) {
          imports.add('integer');
          colDef = `integer('${cName}', { mode: 'timestamp' })`;
        } else if (lowerType.includes('float') || lowerType.includes('numeric') || lowerType.includes('double')) {
          imports.add('real');
          colDef = `real('${cName}')`;
        } else {
          imports.add('text');
          colDef = `text('${cName}')`;
          if (col.isPrimaryKey) colDef += '.primaryKey()';
        }
      }

      if (!col.isNullable && !col.isPrimaryKey) {
        colDef += '.notNull()';
      }
      if (col.isUnique && !col.isPrimaryKey) {
        colDef += '.unique()';
      }

      // Attach FK reference (with optional onDelete) if column participates in a relationship
      const fkRel =
        childRels.find((r) => r.fkColumn.toLowerCase() === cName.toLowerCase()) ||
        (col.references
          ? {
              parentTable: col.references.table,
              pkColumn: col.references.column,
              onDelete: undefined,
            }
          : null);
      if (fkRel && fkRel.parentTable.toLowerCase() !== table.name.toLowerCase()) {
        const parentVar = toSafeJsVarName(fkRel.parentTable);
        const delOpt = fkRel.onDelete ? `, { onDelete: '${fkRel.onDelete.toLowerCase()}' }` : '';
        colDef += `.references(() => ${parentVar}.${fkRel.pkColumn}${delOpt})`;
      }

      colLines.push(`  ${cName}: ${colDef},`);
    }

    const tableNameFn = dialect === 'postgresql' ? 'pgTable' : dialect === 'mysql' ? 'mysqlTable' : 'sqliteTable';
    const exportVar = toSafeJsVarName(table.name);
    let idxExtraArg = '';
    if (table.indexes && table.indexes.length > 0 && dialect === 'postgresql') {
      imports.add('index');
      if (table.indexes.some((i) => i.unique)) imports.add('uniqueIndex');
      const idxLines = table.indexes.map((idx) => {
        const fn = idx.unique ? 'uniqueIndex' : 'index';
        return `  ${idx.name}: ${fn}('${idx.name}').on(${idx.columns.map((c) => `t.${c}`).join(', ')}),`;
      });
      idxExtraArg = `, (t) => ({\n${idxLines.join('\n')}\n})`;
    }
    tableDefinitions.push(`export const ${exportVar} = ${tableNameFn}('${table.name}', {\n${colLines.join('\n')}\n}${idxExtraArg});`);
  }

  // Emit Drizzle relations() helpers when relationships exist
  const relationBlocks: string[] = [];
  if (normalizedRels.length > 0) {
    const outByTable = new Map<string, NormalizedRelation[]>();
    const inByTable = new Map<string, NormalizedRelation[]>();
    for (const rel of normalizedRels) {
      if (rel.isManyToMany) continue;
      const ck = rel.childTable.toLowerCase();
      const pk = rel.parentTable.toLowerCase();
      if (!outByTable.has(ck)) outByTable.set(ck, []);
      if (!inByTable.has(pk)) inByTable.set(pk, []);
      outByTable.get(ck)!.push(rel);
      inByTable.get(pk)!.push(rel);
    }
    for (const table of orderedTables) {
      const tk = table.name.toLowerCase();
      const outs = outByTable.get(tk) || [];
      const ins = inByTable.get(tk) || [];
      if (outs.length === 0 && ins.length === 0) continue;
      const tableVar = toSafeJsVarName(table.name);
      const args = new Set<string>();
      const entries: string[] = [];
      for (const rel of outs) {
        args.add('one');
        const parentVar = toSafeJsVarName(rel.parentTable);
        const relField = singularizeFieldName(rel.parentTable);
        entries.push(
          `  ${relField}: one(${parentVar}, { fields: [${tableVar}.${rel.fkColumn}], references: [${parentVar}.${rel.pkColumn}] }),`
        );
      }
      for (const rel of ins) {
        const childVar = toSafeJsVarName(rel.childTable);
        if (rel.isOneToOne) {
          args.add('one');
          const relField = singularizeFieldName(rel.childTable);
          entries.push(`  ${relField}: one(${childVar}),`);
        } else {
          args.add('many');
          const relField = pluralizeFieldName(rel.childTable);
          entries.push(`  ${relField}: many(${childVar}),`);
        }
      }
      relationBlocks.push(
        `export const ${tableVar}Relations = relations(${tableVar}, ({ ${Array.from(args).join(', ')} }) => ({\n${entries.join('\n')}\n}));`
      );
    }
  }

  // Emit TypeScript row inference types ($inferSelect / $inferInsert)
  const typeDefs = orderedTables.map((table) => {
    const tableVar = toSafeJsVarName(table.name);
    const baseName = (table.name.includes('.') ? table.name.split('.').pop()! : table.name)
      .split(/[^a-zA-Z0-9]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
    const typeName = baseName || 'Row';
    return `export type ${typeName} = typeof ${tableVar}.$inferSelect;\nexport type New${typeName} = typeof ${tableVar}.$inferInsert;`;
  });

  const corePkg =
    dialect === 'postgresql'
      ? 'drizzle-orm/pg-core'
      : dialect === 'mysql'
      ? 'drizzle-orm/mysql-core'
      : 'drizzle-orm/sqlite-core';
  const relationsImport = relationBlocks.length > 0 ? `import { relations } from 'drizzle-orm';\n` : '';
  const importStatement = `${relationsImport}import { ${Array.from(imports).join(', ')} } from '${corePkg}';\n\n`;
  return (
    importStatement +
    [...enumDefs, ...tableDefinitions, ...relationBlocks, ...typeDefs].join('\n\n')
  );
}

export function generateEraserErdDsl(doc: SchemaDocument): string {
  const lines: string[] = ['// Generated by Calque Schema (Eraser DSL Parity)', ''];

  if (doc.enums && doc.enums.length > 0) {
    for (const en of doc.enums) {
      lines.push(`enum ${en.name} {`, ...en.values.map((v) => `  ${v}`), '}', '');
    }
  }

  for (const table of doc.tables) {
    lines.push(`${table.name} {`);
    for (const col of table.columns) {
      const tags: string[] = [];
      if (col.isPrimaryKey) tags.push('pk');
      if (col.isForeignKey) tags.push('fk');
      if (col.isUnique) tags.push('unique');
      if (col.isNullable && !col.isPrimaryKey) tags.push('nullable');
      lines.push(`  ${col.name} ${col.type} ${tags.join(' ')}`.trimEnd());
    }
    if (table.indexes && table.indexes.length > 0) {
      lines.push('  Indexes {');
      for (const idx of table.indexes) {
        lines.push(`    (${idx.columns.join(', ')})${idx.unique ? ' [unique]' : ''}`);
      }
      lines.push('  }');
    }
    lines.push('}');
    lines.push('');
  }

  if (doc.relationships.length > 0) {
    lines.push('// Relationships');
    for (const rel of doc.relationships) {
      const op = rel.cardinality === 'one-to-one' ? '<>' : rel.cardinality === 'one-to-many' ? '<' : '>';
      const meta: string[] = [];
      if (rel.name) meta.push(`label: "${rel.name}"`);
      if (rel.onDelete) meta.push(`delete: ${rel.onDelete.toLowerCase()}`);
      const metaStr = meta.length > 0 ? ` [${meta.join(', ')}]` : '';
      lines.push(`${rel.fromTable}.${rel.fromColumn} ${op} ${rel.toTable}.${rel.toColumn}${metaStr}`);
    }
  }

  return lines.join('\n');
}

export function generateMermaidErd(doc: SchemaDocument): string {
  const lines: string[] = ['erDiagram'];

  for (const rel of doc.relationships) {
    // Mermaid syntax: CUSTOMER ||--o{ ORDER : places
    const leftSymbol = rel.cardinality === 'one-to-one' || rel.cardinality === 'one-to-many' ? '||' : '}o';
    const rightSymbol = rel.cardinality === 'one-to-one' || rel.cardinality === 'many-to-one' ? '||' : 'o{';
    const label = rel.name || 'references';
    lines.push(`    ${rel.fromTable} ${leftSymbol}--${rightSymbol} ${rel.toTable} : "${label}"`);
  }

  for (const table of doc.tables) {
    lines.push(`    ${table.name} {`);
    for (const col of table.columns) {
      const keyTag = col.isPrimaryKey ? 'PK' : col.isForeignKey ? 'FK' : '';
      lines.push(`        ${col.type} ${col.name} ${keyTag}`.trimEnd());
    }
    lines.push('    }');
  }

  return lines.join('\n');
}

export function generateDbml(doc: SchemaDocument): string {
  const lines: string[] = ['// DBML Schema generated by Calque', ''];

  if (doc.enums && doc.enums.length > 0) {
    for (const en of doc.enums) {
      lines.push(`Enum ${en.name} {`, ...en.values.map((v) => `  ${v}`), '}', '');
    }
  }

  for (const table of doc.tables) {
    const pkCols = table.columns.filter((c) => c.isPrimaryKey);
    const hasCompositePk = pkCols.length > 1;
    lines.push(`Table ${table.name} {`);
    for (const col of table.columns) {
      const tags: string[] = [];
      if (col.isPrimaryKey && !hasCompositePk) tags.push('pk');
      if (col.isUnique) tags.push('unique');
      if (!col.isNullable && !col.isPrimaryKey) tags.push('not null');
      if (col.defaultValue) tags.push(`default: \`${col.defaultValue}\``);
      const tagStr = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
      lines.push(`  ${col.name} ${col.type}${tagStr}`);
    }
    if (hasCompositePk || (table.indexes && table.indexes.length > 0)) {
      lines.push('', '  Indexes {');
      if (hasCompositePk) {
        lines.push(`    (${pkCols.map((c) => c.name).join(', ')}) [pk]`);
      }
      for (const idx of table.indexes || []) {
        lines.push(`    (${idx.columns.join(', ')})${idx.unique ? ' [unique]' : ''}`);
      }
      lines.push('  }');
    }
    lines.push('}');
    lines.push('');
  }

  if (doc.relationships.length > 0) {
    for (const rel of doc.relationships) {
      const op = rel.cardinality === 'one-to-one' ? '-' : rel.cardinality === 'one-to-many' ? '<' : '>';
      const del = rel.onDelete ? ` [delete: ${rel.onDelete.toLowerCase()}]` : '';
      lines.push(`Ref: ${rel.fromTable}.${rel.fromColumn} ${op} ${rel.toTable}.${rel.toColumn}${del}`);
    }
  }

  return lines.join('\n');
}

function mapColumnTypeToDialect(rawType: string, dialect: 'postgresql' | 'mysql' | 'sqlite'): string {
  const lower = rawType.toLowerCase();
  if (lower.includes('serial')) return dialect === 'postgresql' ? 'SERIAL' : 'INTEGER AUTO_INCREMENT';
  if (lower.includes('uuid')) return dialect === 'postgresql' ? 'UUID' : 'VARCHAR(36)';
  if (lower.includes('int')) return 'INTEGER';
  if (lower.includes('bool')) return dialect === 'sqlite' ? 'INTEGER' : 'BOOLEAN';
  if (lower.includes('text')) return 'TEXT';
  if (lower.includes('varchar') || lower.includes('string')) return dialect === 'sqlite' ? 'TEXT' : 'VARCHAR(255)';
  if (lower.includes('time') || lower.includes('date')) return dialect === 'sqlite' ? 'TEXT' : 'TIMESTAMP WITH TIME ZONE';
  return rawType.toUpperCase();
}

function mapColumnTypeToPrisma(rawType: string): string {
  const lower = rawType.toLowerCase();
  if (lower.includes('bigint')) return 'BigInt';
  if (lower.includes('serial') || lower.includes('int')) return 'Int';
  if (lower.includes('uuid') || lower.includes('text') || lower.includes('varchar') || lower.includes('string')) return 'String';
  if (lower.includes('bool')) return 'Boolean';
  if (lower.includes('time') || lower.includes('date')) return 'DateTime';
  if (lower.includes('float') || lower.includes('double') || lower.includes('numeric') || lower.includes('decimal')) return 'Float';
  if (lower.includes('json')) return 'Json';
  return 'String';
}

// ==========================================
// 5. CROW'S FOOT ERD CONNECTOR ENGINE
// ==========================================

export type CrowsFootNotation = 'one-mandatory' | 'one-optional' | 'many-mandatory' | 'many-optional';

export interface CrowsFootGlyph {
  path: string;
  circle?: { cx: number; cy: number; r: number };
  lines: Array<{ x1: number; y1: number; x2: number; y2: number }>;
}

/**
 * Computes exact vector lines and circles for Crow's Foot ERD symbols at an endpoint (x, y)
 * oriented along a given incoming angle (in radians).
 */
export function computeCrowsFootGlyph(
  notation: CrowsFootNotation,
  x: number,
  y: number,
  angleRad: number,
  scale = 1
): CrowsFootGlyph {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);

  // Unit vectors: u is pointing backward from (x,y) along the connector line; v is perpendicular
  const ux = -cos;
  const uy = -sin;
  const vx = -sin;
  const vy = cos;

  const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  let circle: { cx: number; cy: number; r: number } | undefined;

  const s = scale * 8;

  if (notation === 'one-mandatory') {
    // Two parallel tick marks crossing the line
    // Tick 1 at dist 6
    const d1 = s * 0.75;
    lines.push({
      x1: x + ux * d1 + vx * s * 0.75,
      y1: y + uy * d1 + vy * s * 0.75,
      x2: x + ux * d1 - vx * s * 0.75,
      y2: y + uy * d1 - vy * s * 0.75,
    });
    // Tick 2 at dist 14
    const d2 = s * 1.5;
    lines.push({
      x1: x + ux * d2 + vx * s * 0.75,
      y1: y + uy * d2 + vy * s * 0.75,
      x2: x + ux * d2 - vx * s * 0.75,
      y2: y + uy * d2 - vy * s * 0.75,
    });
  } else if (notation === 'one-optional') {
    // Circle at dist 14, single tick mark at dist 6
    const d1 = s * 0.75;
    lines.push({
      x1: x + ux * d1 + vx * s * 0.75,
      y1: y + uy * d1 + vy * s * 0.75,
      x2: x + ux * d1 - vx * s * 0.75,
      y2: y + uy * d1 - vy * s * 0.75,
    });
    const dCircle = s * 1.7;
    circle = {
      cx: x + ux * dCircle,
      cy: y + uy * dCircle,
      r: s * 0.5,
    };
  } else if (notation === 'many-mandatory') {
    // Crow's foot branches spreading back from (x,y) to dist 10, plus a tick mark at dist 14
    const dSpread = s * 1.25;
    lines.push({
      x1: x,
      y1: y,
      x2: x + ux * dSpread + vx * s * 0.8,
      y2: y + uy * dSpread + vy * s * 0.8,
    });
    lines.push({
      x1: x,
      y1: y,
      x2: x + ux * dSpread - vx * s * 0.8,
      y2: y + uy * dSpread - vy * s * 0.8,
    });
    // Bar at dist 16
    const dBar = s * 1.8;
    lines.push({
      x1: x + ux * dBar + vx * s * 0.75,
      y1: y + uy * dBar + vy * s * 0.75,
      x2: x + ux * dBar - vx * s * 0.75,
      y2: y + uy * dBar - vy * s * 0.75,
    });
  } else if (notation === 'many-optional') {
    // Crow's foot branches spreading back from (x,y) to dist 10, plus circle at dist 16
    const dSpread = s * 1.25;
    lines.push({
      x1: x,
      y1: y,
      x2: x + ux * dSpread + vx * s * 0.8,
      y2: y + uy * dSpread + vy * s * 0.8,
    });
    lines.push({
      x1: x,
      y1: y,
      x2: x + ux * dSpread - vx * s * 0.8,
      y2: y + uy * dSpread - vy * s * 0.8,
    });
    // Circle at dist 18
    const dCircle = s * 2.0;
    circle = {
      cx: x + ux * dCircle,
      cy: y + uy * dCircle,
      r: s * 0.5,
    };
  }

  let path = '';
  for (const l of lines) {
    path += `M ${l.x1.toFixed(1)} ${l.y1.toFixed(1)} L ${l.x2.toFixed(1)} ${l.y2.toFixed(1)} `;
  }

  return {
    path: path.trim(),
    circle,
    lines,
  };
}

/**
 * Computes exact pixel port position for a given column index within a table element
 */
export function computeTableFieldPort(
  tableRect: { x: number; y: number; width: number; height: number; headerHeight: number; rowHeight: number },
  fieldIndex: number,
  side: 'left' | 'right'
): { x: number; y: number } {
  const y = tableRect.y + tableRect.headerHeight + fieldIndex * tableRect.rowHeight + tableRect.rowHeight / 2;
  const x = side === 'left' ? tableRect.x : tableRect.x + tableRect.width;
  return { x, y };
}

// ==========================================
// 6. ARCHITECTURE DRIFT DETECTOR
// ==========================================

export interface InfraResource {
  id: string;
  name: string;
  type: string;
  config?: Record<string, any>;
}

export interface DriftDiffResult {
  addedInInfra: InfraResource[];
  removedFromInfra: InfraResource[];
  driftedConfig: Array<{
    id: string;
    name: string;
    type: string;
    changes: Array<{ key: string; diagramValue: any; infraValue: any }>;
  }>;
  aligned: InfraResource[];
  driftScore: number;
}

export interface ParsedInfraDefinition {
  resources: InfraResource[];
  format: 'json' | 'terraform' | 'empty';
  error?: string;
}

/**
 * Parses either JSON infra snapshots ([{ name, type, config }]) OR Terraform HCL (.tf resource blocks)
 * into normalized InfraResource entries for Architecture Drift Detection.
 */
export function parseInfraDefinitionForDrift(rawInput: string): ParsedInfraDefinition {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { resources: [], format: 'empty' };
  }

  // 1. JSON path
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.resources)
        ? parsed.resources
        : [parsed];
      const resources: InfraResource[] = list
        .filter((item: unknown): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item: Record<string, unknown>, idx: number) => ({
          id: String(item.id || `infra_${idx}`),
          name: String(item.name || item.label || item.id || `Resource ${idx + 1}`),
          type: String(item.type || item.resourceType || 'service'),
          config:
            item.config && typeof item.config === 'object'
              ? (item.config as Record<string, any>)
              : undefined,
        }));
      return { resources, format: 'json' };
    } catch (err) {
      return {
        resources: [],
        format: 'json',
        error: `Invalid JSON: ${err instanceof Error ? err.message : 'Syntax error'}`,
      };
    }
  }

  // 2. Terraform HCL (.tf) path: resource "aws_db_instance" "ledger_db" { ... }
  const tfResources: InfraResource[] = [];
  const blockHeaderRegex = /(resource|data|module)\s+"([^"]+)"(?:\s+"([^"]+)")?\s*\{/g;
  let match: RegExpExecArray | null;

  while ((match = blockHeaderRegex.exec(trimmed)) !== null) {
    const kind = match[1];
    const resType = match[2];
    const resLabel = match[3] || resType;
    const bodyStart = match.index + match[0].length;
    let depth = 1;
    let cursor = bodyStart;
    while (cursor < trimmed.length && depth > 0) {
      if (trimmed[cursor] === '{') depth++;
      else if (trimmed[cursor] === '}') depth--;
      cursor++;
    }
    if (depth !== 0) {
      return {
        resources: [],
        format: 'terraform',
        error: `Unclosed Terraform block for ${kind} "${resType}" "${resLabel}".`,
      };
    }
    const body = trimmed.slice(bodyStart, cursor - 1);
    const config: Record<string, string> = {};
    const kvRegex = /^\s*([a-zA-Z0-9_]+)\s*=\s*["']?([^"'\n#]+)["']?/gm;
    let kv: RegExpExecArray | null;
    while ((kv = kvRegex.exec(body)) !== null) {
      const k = kv[1].trim();
      const v = kv[2].trim();
      if (k !== 'tags' && !v.startsWith('{')) {
        config[k] = v;
      }
    }
    const tagNameMatch = body.match(/\bName\s*=\s*"([^"]+)"/);
    const displayName = tagNameMatch ? tagNameMatch[1] : resLabel.replace(/_/g, ' ');
    tfResources.push({
      id: `${resType}.${resLabel}`,
      name: displayName,
      type: resType,
      config: Object.keys(config).length > 0 ? config : undefined,
    });
    blockHeaderRegex.lastIndex = cursor;
  }

  if (tfResources.length === 0) {
    return {
      resources: [],
      format: 'terraform',
      error: 'Expected a JSON array ([{ "name": ... }]) or Terraform HCL blocks (resource "aws_..." "name" { ... }).',
    };
  }

  return { resources: tfResources, format: 'terraform' };
}

export function detectArchitectureDrift(
  diagramResources: InfraResource[],
  actualInfraResources: InfraResource[]
): DriftDiffResult {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const diagramMap = new Map<string, InfraResource>();
  for (const r of diagramResources) {
    diagramMap.set(norm(r.name) || r.name.toLowerCase().trim(), r);
  }

  const infraMap = new Map<string, InfraResource>();
  for (const r of actualInfraResources) {
    infraMap.set(norm(r.name) || r.name.toLowerCase().trim(), r);
  }

  const addedInInfra: InfraResource[] = [];
  const removedFromInfra: InfraResource[] = [];
  const driftedConfig: DriftDiffResult['driftedConfig'] = [];
  const aligned: InfraResource[] = [];

  // Check actual infra items against diagram
  for (const [key, infraRes] of infraMap.entries()) {
    const diagRes = diagramMap.get(key);
    if (!diagRes) {
      addedInInfra.push(infraRes);
    } else {
      // Compare configurations
      const changes: Array<{ key: string; diagramValue: any; infraValue: any }> = [];
      const allKeys = new Set([...Object.keys(diagRes.config || {}), ...Object.keys(infraRes.config || {})]);

      for (const k of allKeys) {
        const v1 = diagRes.config ? diagRes.config[k] : undefined;
        const v2 = infraRes.config ? infraRes.config[k] : undefined;
        if (v1 !== v2) {
          changes.push({ key: k, diagramValue: v1, infraValue: v2 });
        }
      }

      if (changes.length > 0) {
        driftedConfig.push({
          id: diagRes.id,
          name: diagRes.name,
          type: diagRes.type,
          changes,
        });
      } else {
        aligned.push(diagRes);
      }
    }
  }

  // Check diagram items that don't exist in actual infra
  for (const [key, diagRes] of diagramMap.entries()) {
    if (!infraMap.has(key)) {
      removedFromInfra.push(diagRes);
    }
  }

  const total = aligned.length + driftedConfig.length + addedInInfra.length + removedFromInfra.length;
  const driftScore = total > 0 ? Math.round((aligned.length / total) * 100) : 100;

  return {
    addedInInfra,
    removedFromInfra,
    driftedConfig,
    aligned,
    driftScore,
  };
}

// ==========================================
// 7. CLOUD COST REFERENCE BOM ESTIMATOR & TERRAFORM GENERATOR
// ==========================================

export interface CloudCostItem {
  id: string;
  name: string;
  cloud: 'aws' | 'gcp' | 'azure';
  category: 'compute' | 'database' | 'storage' | 'cache' | 'network' | 'serverless';
  tier: string;
  count: number;
  unitMonthlyRate: number;
  monthlyTotal: number;
  annualTotal: number;
}

export interface CloudCostEstimate {
  items: CloudCostItem[];
  totalMonthly: number;
  totalAnnual: number;
}

const REFERENCE_RATES: Record<string, number> = {
  // AWS
  'aws-ec2-t4g.nano': 3.06,
  'aws-ec2-t4g.micro': 6.13,
  'aws-ec2-t4g.small': 12.26,
  'aws-ec2-t4g.medium': 24.53,
  'aws-ec2-m6g.large': 56.21,
  'aws-ecs-fargate': 36.2,
  'aws-rds-db.t4g.micro': 12.5,
  'aws-rds-db.t4g.medium': 50.0,
  'aws-rds-db.r6g.large': 180.0,
  'aws-s3-standard': 23.0, // per TB estimated
  'aws-lambda': 5.0, // base baseline
  'aws-elasticache-redis': 35.0,
  'aws-msk-kafka': 115.0,
  'aws-apigateway-http': 14.0,
  'aws-cloudfront-cdn': 18.0,

  // GCP
  'gcp-compute-e2-micro': 6.11,
  'gcp-compute-e2-medium': 24.45,
  'gcp-cloud-sql-db-f1-micro': 9.25,
  'gcp-cloud-sql-custom-2': 65.0,
  'gcp-cloud-storage': 20.0,
  'gcp-cloud-functions': 5.0,

  // Azure
  'azure-vm-b1s': 7.59,
  'azure-vm-b2s': 30.36,
  'azure-sql-db-standard': 14.72,
  'azure-blob-storage': 20.8,
};

const NON_BILLABLE_VARIANTS = new Set([
  'vpc-boundary',
  'swimlane',
  'legend-card',
  'status-badge',
  'sla-pill',
  'checklist-card',
  'divider-line',
  'erd-table',
  'sticky',
  'matrix-2x2',
  'section-banner',
  'kanban-column',
  'timeline-roadmap',
]);

const BILLABLE_ICON_KEYS = new Set([
  'service',
  'gateway',
  'balancer',
  'loadbalancer',
  'cdn',
  'postgres',
  'database',
  'redis',
  'cache',
  'queue',
  'kafka',
  'lambda',
  'storage',
  'auth',
  'ai',
  'analytics',
  'k8s',
  'docker',
  'monitor',
  'cloud',
]);

/**
 * Excludes structural frames, VPC boundaries, legends, status pills, ERD tables,
 * and plain unannotated annotation boxes from Cloud Cost BOM calculations.
 */
export function isBillableInfraElement(el: any): boolean {
  if (!el || el.isDeleted || el.isHidden) return false;
  if (
    el.type === 'arrow' ||
    el.type === 'line' ||
    el.type === 'freedraw' ||
    el.type === 'frame' ||
    el.type === 'text' ||
    el.type === 'sticky' ||
    el.type === 'table' ||
    el.type === 'image'
  ) {
    return false;
  }
  if (el.shapeVariant && NON_BILLABLE_VARIANTS.has(el.shapeVariant)) {
    return false;
  }
  // Clients / external actors are users, not billed cloud resources
  if (
    el.iconKey === 'user' ||
    el.iconKey === 'person' ||
    el.iconKey === 'browser' ||
    el.iconKey === 'webapp' ||
    el.iconKey === 'web' ||
    el.iconKey === 'mobile' ||
    el.shapeVariant === 'browser' ||
    el.shapeVariant === 'phone' ||
    el.shapeVariant === 'actor'
  ) {
    return false;
  }
  if (el.iconKey && BILLABLE_ICON_KEYS.has(el.iconKey)) return true;
  if (
    el.shapeVariant === 'cylinder' ||
    el.shapeVariant === 'c4-container' ||
    el.shapeVariant === 'cloud' ||
    el.shapeVariant === 'tech-aws' ||
    el.shapeVariant === 'tech-gcp' ||
    el.shapeVariant === 'tech-azure' ||
    el.shapeVariant === 'tech-k8s'
  ) {
    return true;
  }
  return false;
}

export function extractBillableCloudNodes(
  elements: any[]
): Array<{ id: string; name: string; type: string; cloud?: 'aws' | 'gcp' | 'azure'; tier?: string; count?: number }> {
  return elements
    .filter(isBillableInfraElement)
    .map((el) => {
      const label = (el.text || el.name || 'Compute Node').split('\n')[0].trim();
      const subtitle = (el.subtitle || '').toLowerCase();
      const lower = `${label} ${subtitle} ${el.iconKey || ''}`.toLowerCase();
      const cloud: 'aws' | 'gcp' | 'azure' =
        lower.includes('gcp') || lower.includes('bigquery') || el.shapeVariant === 'tech-gcp'
          ? 'gcp'
          : lower.includes('azure') || el.shapeVariant === 'tech-azure'
          ? 'azure'
          : 'aws';
      const typeToken = el.iconKey || el.shapeVariant || lower;
      let tier: string | undefined;
      if (lower.includes('postgres') || lower.includes('rds') || lower.includes('sql')) {
        tier = lower.includes('ha') || lower.includes('primary') ? 'rds-db.t4g.medium' : 'rds-db.t4g.micro';
      } else if (lower.includes('redis') || lower.includes('cache')) {
        tier = 'elasticache-redis';
      } else if (lower.includes('kafka') || lower.includes('queue') || lower.includes('msk')) {
        tier = 'msk-kafka';
      } else if (lower.includes('gateway') || lower.includes('envoy')) {
        tier = 'apigateway-http';
      } else if (lower.includes('cdn') || lower.includes('cloudfront')) {
        tier = 'cloudfront-cdn';
      } else if (lower.includes('ecs') || lower.includes('k8s') || lower.includes('service')) {
        tier = 'ecs-fargate';
      }
      return {
        id: el.id,
        name: label,
        type: String(typeToken),
        cloud,
        tier,
        count: 1,
      };
    });
}

export function estimateCloudCost(
  nodes: Array<{ id: string; name: string; type: string; cloud?: 'aws' | 'gcp' | 'azure'; tier?: string; count?: number }>
): CloudCostEstimate {
  const items: CloudCostItem[] = [];

  for (const node of nodes) {
    const cloud = node.cloud || detectCloudFromType(node.type);
    const count = Math.max(1, node.count || 1);
    const tier = node.tier || getDefaultTier(node.type);
    const rateKey = `${cloud}-${tier}`.toLowerCase();

    // Look up or fallback to average rate
    let unitRate = REFERENCE_RATES[rateKey];
    if (unitRate === undefined) {
      const lt = node.type.toLowerCase();
      if (lt.includes('db') || lt.includes('rds') || lt.includes('sql') || lt.includes('postgres')) unitRate = 45.0;
      else if (lt.includes('lambda') || lt.includes('function')) unitRate = 5.0;
      else if (lt.includes('s3') || lt.includes('storage')) unitRate = 20.0;
      else if (lt.includes('redis') || lt.includes('cache')) unitRate = 35.0;
      else if (lt.includes('kafka') || lt.includes('queue')) unitRate = 95.0;
      else if (lt.includes('gateway') || lt.includes('cdn') || lt.includes('lb')) unitRate = 18.0;
      else unitRate = 25.0;
    }

    const monthlyTotal = Math.round(unitRate * count * 100) / 100;
    const annualTotal = Math.round(monthlyTotal * 12 * 100) / 100;

    items.push({
      id: node.id,
      name: node.name,
      cloud,
      category: categorizeNodeType(node.type),
      tier,
      count,
      unitMonthlyRate: unitRate,
      monthlyTotal,
      annualTotal,
    });
  }

  const totalMonthly = items.reduce((sum, item) => sum + item.monthlyTotal, 0);
  const totalAnnual = items.reduce((sum, item) => sum + item.annualTotal, 0);

  return {
    items,
    totalMonthly: Math.round(totalMonthly * 100) / 100,
    totalAnnual: Math.round(totalAnnual * 100) / 100,
  };
}

function detectCloudFromType(type: string): 'aws' | 'gcp' | 'azure' {
  const lower = type.toLowerCase();
  if (lower.startsWith('gcp') || lower.includes('google')) return 'gcp';
  if (lower.startsWith('azure') || lower.includes('microsoft')) return 'azure';
  return 'aws';
}

function getDefaultTier(type: string): string {
  const lower = type.toLowerCase();
  if (lower.includes('ec2') || lower.includes('server')) return 'ec2-t4g.small';
  if (lower.includes('ecs') || lower.includes('k8s') || lower.includes('service')) return 'ecs-fargate';
  if (lower.includes('rds') || lower.includes('db') || lower.includes('postgres')) return 'rds-db.t4g.micro';
  if (lower.includes('redis') || lower.includes('cache')) return 'elasticache-redis';
  if (lower.includes('kafka') || lower.includes('queue')) return 'msk-kafka';
  if (lower.includes('gateway')) return 'apigateway-http';
  if (lower.includes('cdn')) return 'cloudfront-cdn';
  if (lower.includes('s3') || lower.includes('storage')) return 's3-standard';
  if (lower.includes('lambda')) return 'lambda';
  return 't4g.micro';
}

function categorizeNodeType(type: string): CloudCostItem['category'] {
  const lower = type.toLowerCase();
  if (lower.includes('db') || lower.includes('rds') || lower.includes('sql') || lower.includes('postgres')) return 'database';
  if (lower.includes('s3') || lower.includes('storage') || lower.includes('bucket')) return 'storage';
  if (lower.includes('cache') || lower.includes('redis')) return 'cache';
  if (lower.includes('lambda') || lower.includes('function')) return 'serverless';
  if (lower.includes('gateway') || lower.includes('vpc') || lower.includes('dns') || lower.includes('lb') || lower.includes('cdn')) return 'network';
  return 'compute';
}

/**
 * Generates an AWS Terraform HCL scaffold directly from live architecture canvas elements.
 */
export function generateTerraformHcl(elements: any[], boardTitle = 'System Architecture'): string {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const vpcs = active.filter((e) => e.shapeVariant === 'vpc-boundary');
  const infraNodes = active.filter(isBillableInfraElement);

  const sanitizeTfId = (raw: string, used: Set<string>): string => {
    let base =
      raw
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'resource';
    if (/^[0-9]/.test(base)) base = `res_${base}`;
    let cand = base;
    let i = 2;
    while (used.has(cand)) cand = `${base}_${i++}`;
    used.add(cand);
    return cand;
  };

  const lines: string[] = [
    `# Terraform HCL Scaffold — ${boardTitle}`,
    '# Generated by Calque Architect',
    '',
    'terraform {',
    '  required_version = ">= 1.6.0"',
    '  required_providers {',
    '    aws = {',
    '      source  = "hashicorp/aws"',
    '      version = "~> 5.0"',
    '    }',
    '  }',
    '}',
    '',
    'provider "aws" {',
    '  region = var.aws_region',
    '}',
    '',
    'variable "aws_region" {',
    '  type    = string',
    '  default = "us-east-1"',
    '}',
    '',
  ];

  const usedIds = new Set<string>();
  const isSubnetBoundary = (el: any) => {
    const label = `${el.text || ''} ${el.name || ''} ${el.roleLayer || ''} ${el.subtitle || ''}`.toLowerCase();
    return /\bsubnet\b|\bpublic\s+az\b|\bprivate\s+az\b|availability\s+zone|\baz[-_\s]?[a-z0-9]/i.test(label);
  };
  const vpcBoundaries = vpcs.filter((v) => !isSubnetBoundary(v));
  const subnetBoundaries = vpcs.filter((v) => isSubnetBoundary(v));
  const vpcResourceRefs: Array<{ el: any; tfId: string }> = [];

  for (const vpc of vpcBoundaries) {
    const name = (vpc.text || vpc.name || 'production_vpc').split('\n')[0].trim();
    const tfId = sanitizeTfId(name, usedIds);
    vpcResourceRefs.push({ el: vpc, tfId });
    lines.push(
      `resource "aws_vpc" "${tfId}" {`,
      '  cidr_block           = "10.0.0.0/16"',
      '  enable_dns_hostnames = true',
      '  enable_dns_support   = true',
      '  tags = {',
      `    Name      = "${name.replace(/"/g, '')}"`,
      `    Owner     = "${(vpc.ownerName || 'Platform').replace(/"/g, '')}"`,
      '    ManagedBy = "Calque Architect"',
      '  }',
      '}',
      ''
    );
  }

  if (subnetBoundaries.length > 0 && vpcResourceRefs.length === 0) {
    const defaultVpcId = sanitizeTfId('main_vpc', usedIds);
    vpcResourceRefs.push({ el: null, tfId: defaultVpcId });
    lines.push(
      `resource "aws_vpc" "${defaultVpcId}" {`,
      '  cidr_block           = "10.0.0.0/16"',
      '  enable_dns_hostnames = true',
      '  enable_dns_support   = true',
      '  tags = {',
      '    Name      = "Main VPC"',
      '    ManagedBy = "Calque Architect"',
      '  }',
      '}',
      ''
    );
  }

  subnetBoundaries.forEach((sub, idx) => {
    const name = (sub.text || sub.name || `subnet_${idx + 1}`).split('\n')[0].trim();
    const tfId = sanitizeTfId(name, usedIds);
    const isPublic = /\bpublic\b/i.test(`${name} ${sub.subtitle || ''}`);
    const enclosing = vpcResourceRefs.find((v) => {
      if (!v.el) return false;
      const cx = sub.x + (sub.width || 0) / 2;
      const cy = sub.y + (sub.height || 0) / 2;
      return cx >= v.el.x && cx <= v.el.x + v.el.width && cy >= v.el.y && cy <= v.el.y + v.el.height;
    }) || vpcResourceRefs[0];
    const cidrMatch = `${name} ${sub.subtitle || ''}`.match(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\/\d{1,2}\b/);
    const cidrBlock = cidrMatch ? cidrMatch[0] : `10.0.${idx + 1}.0/24`;

    lines.push(
      `resource "aws_subnet" "${tfId}" {`,
      `  vpc_id                  = aws_vpc.${enclosing.tfId}.id`,
      `  cidr_block              = "${cidrBlock}"`,
      `  map_public_ip_on_launch = ${isPublic ? 'true' : 'false'}`,
      '  tags = {',
      `    Name      = "${name.replace(/"/g, '')}"`,
      `    Tier      = "${isPublic ? 'public' : 'private'}"`,
      `    Owner     = "${(sub.ownerName || 'Platform').replace(/"/g, '')}"`,
      '    ManagedBy = "Calque Architect"',
      '  }',
      '}',
      ''
    );
  });

  if (infraNodes.length === 0 && vpcs.length === 0) {
    lines.push('# Add cloud services, datastores, queues, or VPC boundaries on canvas to scaffold Terraform resources.');
    return lines.join('\n');
  }

  for (const node of infraNodes) {
    const name = (node.text || node.name || 'Service').split('\n')[0].trim();
    const subtitle = (node.subtitle || '').trim();
    const lower = `${name} ${subtitle} ${node.iconKey || ''} ${node.shapeVariant || ''}`.toLowerCase();
    const tfId = sanitizeTfId(name, usedIds);
    const owner = (node.ownerName || 'Platform Team').replace(/"/g, '');

    if (lower.includes('security group') || lower.includes('firewall') || lower.includes('waf')) {
      lines.push(
        `resource "aws_security_group" "${tfId}" {`,
        `  name        = "${tfId.replace(/_/g, '-')}"`,
        `  description = "${(subtitle || name).replace(/"/g, '')}"`,
        ...(vpcResourceRefs[0] ? [`  vpc_id      = aws_vpc.${vpcResourceRefs[0].tfId}.id`] : []),
        '  tags = {',
        `    Name  = "${name.replace(/"/g, '')}"`,
        `    Owner = "${owner}"`,
        '  }',
        '}',
        ''
      );
    } else if (lower.includes('alb') || lower.includes('elb') || lower.includes('nlb') || lower.includes('load balancer') || node.iconKey === 'balancer') {
      lines.push(
        `resource "aws_lb" "${tfId}" {`,
        `  name               = "${tfId.replace(/_/g, '-').slice(0, 32)}"`,
        '  internal           = false',
        '  load_balancer_type = "application"',
        '  tags = {',
        `    Name  = "${name.replace(/"/g, '')}"`,
        `    Owner = "${owner}"`,
        '  }',
        '}',
        ''
      );
    } else if (lower.includes('ec2') || lower.includes('bastion') || lower.includes('vm')) {
      lines.push(
        `resource "aws_instance" "${tfId}" {`,
        '  ami           = "ami-0c55b159cbfafe1f0"',
        '  instance_type = "t4g.small"',
        '  tags = {',
        `    Name  = "${name.replace(/"/g, '')}"`,
        `    Owner = "${owner}"`,
        '  }',
        '}',
        ''
      );
    } else if (lower.includes('postgres') || lower.includes('rds') || lower.includes('database') || node.shapeVariant === 'cylinder') {
      lines.push(
        `resource "aws_db_instance" "${tfId}" {`,
        `  identifier          = "${tfId.replace(/_/g, '-')}"`,
        '  engine              = "postgres"',
        '  engine_version      = "16.2"',
        '  instance_class      = "db.t4g.medium"',
        '  allocated_storage   = 100',
        '  multi_az            = true',
        '  storage_encrypted   = true',
        '  skip_final_snapshot = true',
        '  tags = {',
        `    Name      = "${name.replace(/"/g, '')}"`,
        `    Owner     = "${owner}"`,
        `    SLA       = "${(node.slaMetric || '99.95%').replace(/"/g, '')}"`,
        '  }',
        '}',
        ''
      );
    } else if (lower.includes('redis') || lower.includes('cache')) {
      lines.push(
        `resource "aws_elasticache_cluster" "${tfId}" {`,
        `  cluster_id           = "${tfId.replace(/_/g, '-')}"`,
        '  engine               = "redis"',
        '  node_type            = "cache.t4g.small"',
        '  num_cache_nodes      = 2',
        '  parameter_group_name = "default.redis7"',
        '  tags = {',
        `    Name  = "${name.replace(/"/g, '')}"`,
        `    Owner = "${owner}"`,
        '  }',
        '}',
        ''
      );
    } else if (lower.includes('kafka') || lower.includes('queue') || lower.includes('event')) {
      lines.push(
        `resource "aws_msk_cluster" "${tfId}" {`,
        `  cluster_name           = "${tfId.replace(/_/g, '-')}"`,
        '  kafka_version          = "3.6.0"',
        '  number_of_broker_nodes = 3',
        '  broker_node_group_info {',
        '    instance_type = "kafka.t3.small"',
        '  }',
        '  tags = {',
        `    Name  = "${name.replace(/"/g, '')}"`,
        `    Owner = "${owner}"`,
        '  }',
        '}',
        ''
      );
    } else if (lower.includes('s3') || lower.includes('storage') || lower.includes('bucket')) {
      lines.push(
        `resource "aws_s3_bucket" "${tfId}" {`,
        `  bucket_prefix = "${tfId.replace(/_/g, '-').slice(0, 32)}-"`,
        '  tags = {',
        `    Name  = "${name.replace(/"/g, '')}"`,
        `    Owner = "${owner}"`,
        '  }',
        '}',
        ''
      );
    } else if (lower.includes('lambda') || lower.includes('function')) {
      lines.push(
        `resource "aws_lambda_function" "${tfId}" {`,
        `  function_name = "${tfId.replace(/_/g, '-')}"`,
        '  runtime       = "nodejs20.x"',
        '  handler       = "index.handler"',
        '  memory_size   = 512',
        '  tags = {',
        `    Name  = "${name.replace(/"/g, '')}"`,
        `    Owner = "${owner}"`,
        '  }',
        '}',
        ''
      );
    } else if (lower.includes('gateway') || lower.includes('envoy')) {
      lines.push(
        `resource "aws_apigatewayv2_api" "${tfId}" {`,
        `  name          = "${name.replace(/"/g, '')}"`,
        '  protocol_type = "HTTP"',
        '  tags = {',
        `    Name  = "${name.replace(/"/g, '')}"`,
        `    Owner = "${owner}"`,
        '  }',
        '}',
        ''
      );
    } else if (lower.includes('cdn') || lower.includes('cloudfront')) {
      lines.push(
        `resource "aws_cloudfront_distribution" "${tfId}" {`,
        '  enabled = true',
        `  comment = "${name.replace(/"/g, '')}"`,
        '  tags = {',
        `    Name  = "${name.replace(/"/g, '')}"`,
        `    Owner = "${owner}"`,
        '  }',
        '}',
        ''
      );
    } else {
      lines.push(
        `resource "aws_ecs_service" "${tfId}" {`,
        `  name          = "${tfId.replace(/_/g, '-')}"`,
        '  desired_count = 2',
        '  launch_type   = "FARGATE"',
        '  tags = {',
        `    Name    = "${name.replace(/"/g, '')}"`,
        `    Runtime = "${(subtitle || 'Container').replace(/"/g, '')}"`,
        `    Owner   = "${owner}"`,
        '  }',
        '}',
        ''
      );
    }
  }

  return lines.join('\n').trim();
}

export interface DataDictionaryEntry {
  tableId: string;
  tableName: string;
  columnName: string;
  dataType: string;
  constraint: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  isUnique: boolean;
  isNullable: boolean;
  referencesTarget?: string;
}

/**
 * Extracts a searchable column-level Data Dictionary across all ERD / Table elements on canvas.
 */
export function extractDataDictionaryRows(elements: any[]): DataDictionaryEntry[] {
  const schema = serializeElementsToSchemaDocument(elements);
  const tableElByName = new Map<string, any>();
  for (const el of elements) {
    if (!el.isDeleted && (el.shapeVariant === 'erd-table' || (el.type === 'table' && el.tableData))) {
      const name = (el.text || el.name || el.tableData?.rows?.[0]?.[0] || 'table').trim();
      tableElByName.set(name.toLowerCase(), el);
    }
  }
  const tableByName = new Map(schema.tables.map((t) => [t.name.toLowerCase(), t]));
  const normalizedRels = schema.relationships.map((r) => resolveParentChildRelation(r, tableByName));

  const entries: DataDictionaryEntry[] = [];
  for (const table of schema.tables) {
    const tableId = tableElByName.get(table.name.toLowerCase())?.id || table.name;
    for (const col of table.columns) {
      const badges: string[] = [];
      if (col.isPrimaryKey) badges.push('PK');
      if (col.isForeignKey) badges.push('FK');
      if (col.isUnique) badges.push('UQ');
      if (!col.isNullable && !col.isPrimaryKey) badges.push('NN');
      const matchedRel = normalizedRels.find(
        (r) =>
          !r.isManyToMany &&
          r.childTable.toLowerCase() === table.name.toLowerCase() &&
          r.fkColumn.toLowerCase() === col.name.toLowerCase()
      );
      entries.push({
        tableId,
        tableName: table.name,
        columnName: col.name,
        dataType: col.type,
        constraint: badges.join(' · ') || '—',
        isPrimaryKey: Boolean(col.isPrimaryKey),
        isForeignKey: Boolean(col.isForeignKey),
        isUnique: Boolean(col.isUnique),
        isNullable: Boolean(col.isNullable),
        referencesTarget: matchedRel
          ? `${matchedRel.parentTable}.${matchedRel.pkColumn}`
          : col.references
          ? `${col.references.table}.${col.references.column}`
          : undefined,
      });
    }
  }
  return entries;
}

// ==========================================
// 8. CONVERTERS & CANVAS SERIALIZER
// ==========================================

export function parseDbml(dbml: string): SchemaDocument {
  const tables: SchemaTable[] = [];
  const relationships: SchemaRelationship[] = [];
  const enums: SchemaEnum[] = [];

  const clean = dbml.replace(/\/\*[\s\S]*?\*\//g, '');
  const enumRegex = /\bEnum\s+([a-zA-Z0-9_."]+)\s*\{([\s\S]*?)\}/gi;
  let enMatch: RegExpExecArray | null;
  while ((enMatch = enumRegex.exec(clean)) !== null) {
    const name = enMatch[1].replace(/["`]/g, '').trim();
    const values = enMatch[2]
      .split('\n')
      .map((l) => l.replace(/\/\/.*$/, '').trim().replace(/^['"]|['"]$/g, '').split(/\s+/)[0])
      .filter(Boolean);
    if (name && values.length > 0) enums.push({ name, values });
  }

  const tableRegex = /\bTable\s+([a-zA-Z0-9_."]+)(?:\s+as\s+[a-zA-Z0-9_]+)?(?:\s*\[[^\]]*\])?\s*\{([\s\S]*?)\n\}/gi;
  let tblMatch: RegExpExecArray | null;
  while ((tblMatch = tableRegex.exec(clean)) !== null) {
    const tableName = tblMatch[1].replace(/["`]/g, '').trim();
    const body = tblMatch[2];
    const columns: SchemaColumn[] = [];
    const indexes: SchemaIndex[] = [];
    let inIndexes = false;

    for (const rawLine of body.split('\n')) {
      const line = rawLine.replace(/\/\/.*$/, '').trim();
      if (!line) continue;
      if (/^Indexes\s*\{$/i.test(line)) {
        inIndexes = true;
        continue;
      }
      if (inIndexes) {
        if (line === '}') {
          inIndexes = false;
          continue;
        }
        const compositeMatch = line.match(/^\(([^)]+)\)(?:\s*\[([^\]]*)\])?/);
        const singleMatch = !compositeMatch ? line.match(/^([a-zA-Z0-9_"]+)(?:\s*\[([^\]]*)\])?/) : null;
        if (compositeMatch) {
          const cols = compositeMatch[1].split(',').map((c) => c.replace(/["`]/g, '').trim()).filter(Boolean);
          const attrs = (compositeMatch[2] || '').toLowerCase();
          if (attrs.includes('pk')) {
            for (const c of columns) {
              if (cols.includes(c.name)) c.isPrimaryKey = true;
            }
          } else if (cols.length > 0) {
            indexes.push({
              name: `${attrs.includes('unique') ? 'uq' : 'idx'}_${tableName}_${cols.join('_')}`,
              columns: cols,
              unique: attrs.includes('unique'),
            });
          }
        } else if (singleMatch) {
          const col = singleMatch[1].replace(/["`]/g, '').trim();
          const attrs = (singleMatch[2] || '').toLowerCase();
          indexes.push({
            name: `${attrs.includes('unique') ? 'uq' : 'idx'}_${tableName}_${col}`,
            columns: [col],
            unique: attrs.includes('unique'),
          });
        }
        continue;
      }

      const colMatch = line.match(/^([a-zA-Z0-9_"]+)\s+([a-zA-Z0-9_().,"']+)(?:\s*\[([^\]]*)\])?/);
      if (!colMatch) continue;
      const colName = colMatch[1].replace(/["`]/g, '').trim();
      const colType = colMatch[2].replace(/["`]/g, '').trim();
      const meta = colMatch[3] || '';
      const metaLower = meta.toLowerCase();

      const isPrimaryKey = /\b(?:pk|primary\s+key)\b/.test(metaLower);
      const isUnique = /\bunique\b/.test(metaLower);
      const isNotNull = /\bnot\s+null\b/.test(metaLower);
      const defaultMatch = meta.match(/default:\s*(?:`([^`]+)`|'([^']+)'|"([^"]+)"|([^,\]]+))/i);
      const defaultValue = defaultMatch
        ? (defaultMatch[1] || defaultMatch[2] || defaultMatch[3] || defaultMatch[4] || '').trim()
        : undefined;

      const inlineRefMatch = meta.match(/ref:\s*([><\-])\s*([a-zA-Z0-9_."]+)\.([a-zA-Z0-9_"]+)/i);
      let references: SchemaColumn['references'];
      if (inlineRefMatch) {
        const op = inlineRefMatch[1];
        const toTable = inlineRefMatch[2].replace(/["`]/g, '').trim();
        const toCol = inlineRefMatch[3].replace(/["`]/g, '').trim();
        references = { table: toTable, column: toCol };
        relationships.push({
          id: `${tableName}_${colName}_${toTable}_${toCol}`,
          fromTable: tableName,
          fromColumn: colName,
          toTable,
          toColumn: toCol,
          cardinality: op === '-' ? 'one-to-one' : op === '<' ? 'one-to-many' : 'many-to-one',
          fromMandatory: isNotNull,
          toMandatory: true,
        });
      }

      columns.push({
        name: colName,
        type: colType,
        isPrimaryKey,
        isForeignKey: Boolean(references),
        isUnique,
        isNullable: !isNotNull && !isPrimaryKey,
        ...(defaultValue ? { defaultValue } : {}),
        ...(references ? { references } : {}),
      });
    }

    tables.push({
      name: tableName,
      columns,
      ...(indexes.length > 0 ? { indexes } : {}),
    });
  }

  // Standalone Ref: a.b > c.d [delete: cascade]
  const refRegex = /\bRef(?:\s+[a-zA-Z0-9_]+)?\s*:\s*([a-zA-Z0-9_."]+)\.([a-zA-Z0-9_"]+)\s*([><\-]+)\s*([a-zA-Z0-9_."]+)\.([a-zA-Z0-9_"]+)(?:\s*\[([^\]]*)\])?/gi;
  let refMatch: RegExpExecArray | null;
  while ((refMatch = refRegex.exec(clean)) !== null) {
    const fromTable = refMatch[1].replace(/["`]/g, '').trim();
    const fromColumn = refMatch[2].replace(/["`]/g, '').trim();
    const op = refMatch[3];
    const toTable = refMatch[4].replace(/["`]/g, '').trim();
    const toColumn = refMatch[5].replace(/["`]/g, '').trim();
    const meta = refMatch[6] || '';
    const delMatch = meta.match(/delete:\s*(cascade|set\s*null|restrict|no\s*action)/i);
    const onDelete = delMatch
      ? (delMatch[1].toUpperCase().replace(/\s+/g, ' ') as SchemaRelationship['onDelete'])
      : undefined;

    const cardinality: Cardinality =
      op === '-' || op === '<>' ? 'one-to-one' : op === '<' ? 'one-to-many' : 'many-to-one';

    const fkTbl = tables.find((t) => t.name.toLowerCase() === (cardinality === 'one-to-many' ? toTable : fromTable).toLowerCase());
    const fkCol = fkTbl?.columns.find((c) => c.name === (cardinality === 'one-to-many' ? toColumn : fromColumn));
    if (fkCol) {
      fkCol.isForeignKey = true;
      fkCol.references =
        cardinality === 'one-to-many'
          ? { table: fromTable, column: fromColumn }
          : { table: toTable, column: toColumn };
    }

    const relId = `${fromTable}_${fromColumn}_${toTable}_${toColumn}`;
    if (!relationships.some((r) => r.id === relId)) {
      relationships.push({
        id: relId,
        fromTable,
        fromColumn,
        toTable,
        toColumn,
        cardinality,
        fromMandatory: !fkCol?.isNullable,
        toMandatory: true,
        ...(onDelete ? { onDelete } : {}),
      });
    }
  }

  return {
    dialect: 'postgresql',
    tables,
    relationships,
    ...(enums.length > 0 ? { enums } : {}),
  };
}

export type DataSensitivityTier = 'PII' | 'PCI' | 'SECRET' | null;

export function classifyColumnSensitivity(columnName: string): DataSensitivityTier {
  const name = (columnName || '').trim().toLowerCase();
  if (!name) return null;
  if (/(password|passwd|secret|api_?key|access_?token|refresh_?token|private_?key|salt|totp|credential)/.test(name)) {
    return 'SECRET';
  }
  if (/(card_?number|pan\b|cvv|cvc|iban|routing_?number|bank_?account|payment_?token|credit_?card)/.test(name)) {
    return 'PCI';
  }
  if (/(email|phone|mobile|ssn|social_?security|dob|birth|address|postal|zip_?code|passport|license|ip_?address|first_?name|last_?name|full_?name)/.test(name)) {
    return 'PII';
  }
  return null;
}

export function generateSampleSeedSql(doc: SchemaDocument, rowsPerTable = 3): string {
  const count = Math.max(1, Math.min(10, Math.round(rowsPerTable)));
  const tables = deduplicateSchemaTables(doc.tables);
  if (tables.length === 0) {
    return '-- Add ERD tables or compile SQL/Prisma/DBML to preview sample seed rows.';
  }
  const enumValues = new Map<string, string[]>();
  for (const en of doc.enums || []) {
    enumValues.set(en.name.toLowerCase(), en.values);
  }

  const formatSampleValue = (tableName: string, col: SchemaColumn, rowIdx: number): string => {
    const n = rowIdx + 1;
    const cName = col.name.toLowerCase();
    const tName = col.type.toLowerCase();
    const matchedEnum = enumValues.get(tName);
    if (matchedEnum && matchedEnum.length > 0) {
      return `'${matchedEnum[rowIdx % matchedEnum.length]}'`;
    }
    if (tName.includes('uuid')) {
      const prefix = tableName.replace(/[^a-f0-9]/gi, '').slice(0, 4).padEnd(4, '0').toLowerCase();
      return `'00000000-${prefix}-4000-8000-00000000000${n}'`;
    }
    if (tName.includes('bool')) {
      return n % 2 === 1 ? 'TRUE' : 'FALSE';
    }
    if (tName.includes('int') || tName.includes('serial')) {
      return String(n);
    }
    if (tName.includes('float') || tName.includes('numeric') || tName.includes('decimal') || tName.includes('double')) {
      return (n * 49.5).toFixed(2);
    }
    if (tName.includes('time') || tName.includes('date')) {
      return `'2026-0${Math.min(9, n)}-15T10:00:00Z'`;
    }
    if (tName.includes('json')) {
      return `'{"sample": ${n}}'`;
    }
    if (cName.includes('email')) return `'user${n}@example.com'`;
    if (cName.includes('status')) return `'active'`;
    if (cName.includes('slug')) return `'${tableName.toLowerCase()}-${n}'`;
    if (cName.includes('name') || cName.includes('title')) return `'Sample ${tableName} ${n}'`;
    return `'${cName}_${n}'`;
  };

  const blocks: string[] = [`-- Sample Seed Data (${count} rows/table, generated by Calque Schema)`];
  for (const tbl of tables) {
    if (tbl.columns.length === 0) continue;
    const cols = tbl.columns.map((c) => `"${c.name}"`).join(', ');
    const rows: string[] = [];
    for (let r = 0; r < count; r++) {
      rows.push(`  (${tbl.columns.map((c) => formatSampleValue(tbl.name, c, r)).join(', ')})`);
    }
    blocks.push(`INSERT INTO "${tbl.name}" (${cols}) VALUES\n${rows.join(',\n')};`);
  }
  return blocks.join('\n\n');
}

export function convertSqlToEraserDsl(sql: string, dialect: 'postgresql' | 'mysql' | 'sqlite' = 'postgresql'): string {
  const doc = parseSqlDdl(sql, dialect);
  return generateEraserErdDsl(doc);
}

export function convertPrismaToEraserDsl(prismaCode: string): string {
  const doc = parsePrismaSchema(prismaCode);
  return generateEraserErdDsl(doc);
}

export function convertDbmlToEraserDsl(dbml: string): string {
  const doc = parseDbml(dbml);
  return generateEraserErdDsl(doc);
}

function isManyArrowhead(head?: string | null): boolean {
  return head === 'crowsfoot' || head === 'many-mandatory' || head === 'many-optional';
}

export function serializeElementsToSchemaDocument(elements: any[]): SchemaDocument {
  const tables: SchemaTable[] = [];
  const relationships: SchemaRelationship[] = [];

  const tableElements = elements.filter(
    (e) => !e.isDeleted && (e.shapeVariant === 'erd-table' || (e.type === 'table' && e.tableData))
  );

  const elIdToTableName = new Map<string, string>();
  const tableByName = new Map<string, SchemaTable>();

  for (const el of tableElements) {
    const rawName = (el.text || el.name || el.tableData?.rows?.[0]?.[0] || 'table').trim();
    elIdToTableName.set(el.id, rawName);

    const rows = el.tableData?.rows || [];
    const columns: SchemaColumn[] = [];

    // Header row is index 0: [Table, Type, Key]
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (!r || r.length === 0) continue;
      const colName = (r[0] || `col_${i}`).trim();
      const colType = (r[1] || 'text').trim();
      const rawKey = r[2] || '';
      const tag = rawKey.toUpperCase();

      const delMatch = rawKey.match(/ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION)/i);
      const fkTargetMatch = rawKey.match(/FK\s*->\s*([^\s,·]+)/i);
      let references: SchemaColumn['references'];
      if (fkTargetMatch) {
        const parts = fkTargetMatch[1].split('.');
        references = { table: parts[0], column: parts[1] || 'id' };
      }

      columns.push({
        name: colName,
        type: colType,
        isPrimaryKey: tag.includes('PK'),
        isForeignKey: tag.includes('FK'),
        isUnique: tag.includes('UQ') || tag.includes('UNIQUE'),
        isNullable: !tag.includes('NOT NULL') && !tag.includes('NN') && !tag.includes('PK'),
        ...(references ? { references } : {}),
        ...(delMatch ? { comment: `ON DELETE ${delMatch[1].toUpperCase()}` } : {}),
      });
    }

    const tbl: SchemaTable = {
      name: rawName,
      columns,
      ...(el.tableData?.indexes?.length ? { indexes: el.tableData.indexes } : {}),
    };
    tables.push(tbl);
    tableByName.set(rawName.toLowerCase(), tbl);
  }

  // Find arrows connecting these tables
  const arrowElements = elements.filter(
    (e) => !e.isDeleted && (e.type === 'arrow' || e.type === 'line') && e.startBinding && e.endBinding
  );

  for (const arrow of arrowElements) {
    const fromTable = elIdToTableName.get(arrow.startBinding!.elementId);
    const toTable = elIdToTableName.get(arrow.endBinding!.elementId);
    if (!fromTable || !toTable) continue;

    let cardinality: Cardinality = 'many-to-one';
    const txt = (arrow.text || '').toLowerCase();
    const startMany = isManyArrowhead(arrow.startArrowhead);
    const endMany = isManyArrowhead(arrow.endArrowhead);
    if (txt.includes('1:1') || txt.includes('1 : 1')) cardinality = 'one-to-one';
    else if (txt.includes('1:n') || txt.includes('1 : n')) cardinality = 'one-to-many';
    else if (txt.includes('n:1') || txt.includes('n : 1')) cardinality = 'many-to-one';
    else if (txt.includes('n:m') || txt.includes('n : m')) cardinality = 'many-to-many';
    else if (startMany && endMany) cardinality = 'many-to-many';
    else if (startMany) cardinality = 'many-to-one';
    else if (endMany) cardinality = 'one-to-many';
    else if (arrow.startArrowhead && arrow.endArrowhead) cardinality = 'one-to-one';

    const fromTbl = tableByName.get(fromTable.toLowerCase());
    const toTbl = tableByName.get(toTable.toLowerCase());
    const findPkCol = (t?: SchemaTable) => t?.columns.find((c) => c.isPrimaryKey)?.name || 'id';
    const findFkCol = (t: SchemaTable | undefined, targetName: string) => {
      if (!t) return 'id';
      const root = singularizeFieldName(targetName);
      const fkCols = t.columns.filter((c) => c.isForeignKey);
      return (
        fkCols.find(
          (c) =>
            c.name.toLowerCase() === `${root}_id` ||
            c.name.toLowerCase() === `${root}id` ||
            c.name.toLowerCase().includes(root)
        )?.name ||
        fkCols[0]?.name ||
        'id'
      );
    };

    const fromColumn =
      arrow.startBinding?.columnName ||
      (cardinality === 'many-to-one' ? findFkCol(fromTbl, toTable) : findPkCol(fromTbl));
    const toColumn =
      arrow.endBinding?.columnName ||
      (cardinality === 'one-to-many' ? findFkCol(toTbl, fromTable) : findPkCol(toTbl));

    const fkColObj =
      cardinality === 'one-to-many'
        ? toTbl?.columns.find((c) => c.name === toColumn)
        : fromTbl?.columns.find((c) => c.name === fromColumn);
    let onDelete: SchemaRelationship['onDelete'];
    const delMatch = fkColObj?.comment?.match(/ON DELETE (CASCADE|SET NULL|RESTRICT|NO ACTION)/i);
    if (delMatch) onDelete = delMatch[1].toUpperCase() as SchemaRelationship['onDelete'];

    relationships.push({
      id: arrow.id,
      fromTable,
      fromColumn,
      toTable,
      toColumn,
      cardinality,
      fromMandatory: arrow.startArrowhead === 'one-mandatory' || arrow.startArrowhead === 'many-mandatory',
      toMandatory: arrow.endArrowhead === 'one-mandatory' || arrow.endArrowhead === 'many-mandatory',
      ...(onDelete ? { onDelete } : {}),
      name: arrow.text,
    });
  }

  return {
    dialect: 'postgresql',
    tables,
    relationships,
  };
}

/**
 * Generates an executable SQL ALTER TABLE migration script comparing a baseline schema
 * against a target schema (new tables, added columns, new indexes, new FKs, and dropped-column comments).
 */
export function computeSchemaDiffMigration(
  baseline: SchemaDocument,
  target: SchemaDocument,
  dialect: 'postgresql' | 'mysql' | 'sqlite' = target.dialect || 'postgresql'
): string {
  const stmts: string[] = [
    `-- Calque Schema Migration Diff (${dialect.toUpperCase()})`,
    `-- Baseline: ${baseline.tables.length} tables -> Target: ${target.tables.length} tables`,
  ];

  const baseTables = new Map(baseline.tables.map((t) => [t.name.toLowerCase(), t]));
  const targetTables = new Map(target.tables.map((t) => [t.name.toLowerCase(), t]));

  for (const tbl of target.tables) {
    const baseTbl = baseTables.get(tbl.name.toLowerCase());
    if (!baseTbl) {
      const colLines = tbl.columns.map((c) => {
        const typeStr = mapColumnTypeToDialect(c.type, dialect);
        const nn = !c.isNullable && !c.isPrimaryKey ? ' NOT NULL' : '';
        const pk = c.isPrimaryKey ? ' PRIMARY KEY' : '';
        return `  "${c.name}" ${typeStr}${pk}${nn}`;
      });
      stmts.push(`CREATE TABLE "${tbl.name}" (\n${colLines.join(',\n')}\n);`);
    } else {
      const baseCols = new Map(baseTbl.columns.map((c) => [c.name.toLowerCase(), c]));
      const targetCols = new Map(tbl.columns.map((c) => [c.name.toLowerCase(), c]));

      for (const col of tbl.columns) {
        const prev = baseCols.get(col.name.toLowerCase());
        if (!prev) {
          const typeStr = mapColumnTypeToDialect(col.type, dialect);
          const nn = !col.isNullable && !col.isPrimaryKey ? ' NOT NULL' : '';
          stmts.push(`ALTER TABLE "${tbl.name}" ADD COLUMN "${col.name}" ${typeStr}${nn};`);
        } else if (prev.type.toLowerCase() !== col.type.toLowerCase() && dialect !== 'sqlite') {
          const typeStr = mapColumnTypeToDialect(col.type, dialect);
          stmts.push(
            dialect === 'mysql'
              ? `ALTER TABLE \`${tbl.name}\` MODIFY COLUMN \`${col.name}\` ${typeStr};`
              : `ALTER TABLE "${tbl.name}" ALTER COLUMN "${col.name}" TYPE ${typeStr};`
          );
        }
      }

      for (const prev of baseTbl.columns) {
        if (!targetCols.has(prev.name.toLowerCase())) {
          stmts.push(`-- Review destructive drop: ALTER TABLE "${tbl.name}" DROP COLUMN "${prev.name}";`);
        }
      }

      const baseIdxs = new Set((baseTbl.indexes || []).map((i) => i.columns.join(',').toLowerCase()));
      for (const idx of tbl.indexes || []) {
        if (!baseIdxs.has(idx.columns.join(',').toLowerCase())) {
          stmts.push(
            `CREATE ${idx.unique ? 'UNIQUE ' : ''}INDEX "${idx.name}" ON "${tbl.name}" ("${idx.columns.join('", "')}");`
          );
        }
      }
    }
  }

  for (const prevTbl of baseline.tables) {
    if (!targetTables.has(prevTbl.name.toLowerCase())) {
      stmts.push(`-- Review destructive drop: DROP TABLE "${prevTbl.name}";`);
    }
  }

  const baseRels = new Set(
    baseline.relationships.map(
      (r) => `${r.fromTable}.${r.fromColumn}->${r.toTable}.${r.toColumn}`.toLowerCase()
    )
  );
  const targetByName = new Map(target.tables.map((t) => [t.name.toLowerCase(), t]));
  for (const rawRel of target.relationships) {
    const rel = resolveParentChildRelation(rawRel, targetByName);
    if (rel.isManyToMany) continue;
    const key = `${rel.childTable}.${rel.fkColumn}->${rel.parentTable}.${rel.pkColumn}`.toLowerCase();
    const altKey = `${rawRel.fromTable}.${rawRel.fromColumn}->${rawRel.toTable}.${rawRel.toColumn}`.toLowerCase();
    if (!baseRels.has(key) && !baseRels.has(altKey) && dialect !== 'sqlite') {
      const del = rel.onDelete ? ` ON DELETE ${rel.onDelete}` : ' ON DELETE CASCADE';
      stmts.push(
        `ALTER TABLE "${rel.childTable}" ADD CONSTRAINT "fk_${rel.childTable.replace(/\./g, '_')}_${rel.fkColumn}" FOREIGN KEY ("${rel.fkColumn}") REFERENCES "${rel.parentTable}" ("${rel.pkColumn}")${del};`
      );
    }
  }

  if (stmts.length === 2) {
    stmts.push('-- No schema differences detected.');
  }
  return stmts.join('\n\n');
}

