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

export interface SchemaTable {
  name: string;
  comment?: string;
  columns: SchemaColumn[];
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
  name?: string;
}

export interface SchemaDocument {
  dialect: 'postgresql' | 'mysql' | 'sqlite';
  tables: SchemaTable[];
  relationships: SchemaRelationship[];
}

// ==========================================
// 1. SQL DDL PARSER
// ==========================================

export function parseSqlDdl(sql: string, dialect: 'postgresql' | 'mysql' | 'sqlite' = 'postgresql'): SchemaDocument {
  const tables: SchemaTable[] = [];
  const relationships: SchemaRelationship[] = [];

  // Remove single line comments (-- ...) and block comments (/* ... */)
  const cleanSql = sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/--.*$/gm, '')
    .trim();

  // Match CREATE TABLE statements
  const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"']?[a-zA-Z0-9_]+[`"']?)\s*\(([\s\S]*?)\)(?:;|\s*ENGINE|\s*WITHOUT|\s*$)/gi;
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

      // Check table-level FOREIGN KEY (col) REFERENCES otherTable(otherCol)
      if (upper.startsWith('FOREIGN KEY') || (upper.startsWith('CONSTRAINT') && upper.includes('FOREIGN KEY'))) {
        const fkMatch = line.match(/FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([`"']?[a-zA-Z0-9_]+[`"']?)\s*\(([^)]+)\)/i);
        if (fkMatch) {
          const fkCol = fkMatch[1].replace(/[`"']/g, '').trim();
          const targetTable = fkMatch[2].replace(/[`"']/g, '').trim();
          const targetCol = fkMatch[3].replace(/[`"']/g, '').trim();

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
            cardinality: 'many-to-one',
            fromMandatory: true,
            toMandatory: true,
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
      const inlineRefMatch = rest.match(/REFERENCES\s+([`"']?[a-zA-Z0-9_]+[`"']?)\s*(?:\(([^)]+)\))?/i);
      if (inlineRefMatch) {
        const targetTable = inlineRefMatch[1].replace(/[`"']/g, '').trim();
        const targetCol = (inlineRefMatch[2] || 'id').replace(/[`"']/g, '').trim();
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
    });
  }

  // Also parse standalone ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY
  const alterFkRegex = /ALTER\s+TABLE\s+([`"']?[a-zA-Z0-9_]+[`"']?)\s+ADD\s+(?:CONSTRAINT\s+[`"']?[a-zA-Z0-9_]+[`"']?\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([`"']?[a-zA-Z0-9_]+[`"']?)\s*\(([^)]+)\)/gi;
  let alterMatch: RegExpExecArray | null;
  while ((alterMatch = alterFkRegex.exec(cleanSql)) !== null) {
    const fromT = alterMatch[1].replace(/[`"']/g, '').trim();
    const fromC = alterMatch[2].replace(/[`"']/g, '').trim();
    const toT = alterMatch[3].replace(/[`"']/g, '').trim();
    const toC = alterMatch[4].replace(/[`"']/g, '').trim();

    const tObj = tables.find((t) => t.name === fromT);
    if (tObj) {
      const cObj = tObj.columns.find((c) => c.name === fromC);
      if (cObj) {
        cObj.isForeignKey = true;
        cObj.references = { table: toT, column: toC };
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
        cardinality: 'many-to-one',
        fromMandatory: true,
        toMandatory: true,
      });
    }
  }

  return {
    dialect,
    tables,
    relationships,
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

  const modelRegex = /model\s+([a-zA-Z0-9_]+)\s*\{([\s\S]*?)\}/g;
  let modelMatch: RegExpExecArray | null;

  while ((modelMatch = modelRegex.exec(prismaCode)) !== null) {
    const modelName = modelMatch[1];
    const body = modelMatch[2];
    const columns: SchemaColumn[] = [];

    const lines = body.split('\n');
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('//') || line.startsWith('@@')) continue;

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

      // Check relation attribute: @relation(fields: [userId], references: [id])
      const relMatch = line.match(/@relation\s*\(([^)]+)\)/);
      if (relMatch) {
        const relParams = relMatch[1];
        const fieldsMatch = relParams.match(/fields:\s*\[([^\]]+)\]/);
        const refsMatch = relParams.match(/references:\s*\[([^\]]+)\]/);

        if (fieldsMatch && refsMatch) {
          const fkField = fieldsMatch[1].trim();
          const targetCol = refsMatch[1].trim();
          const targetModel = baseType;

          // Annotate or update relationship
          relationships.push({
            id: `${modelName}_${fkField}_${targetModel}_${targetCol}`,
            fromTable: modelName,
            fromColumn: fkField,
            toTable: targetModel,
            toColumn: targetCol,
            cardinality: isUnique ? 'one-to-one' : 'many-to-one',
            fromMandatory: !isNullable,
            toMandatory: true,
          });

          // Mark FK on that column if already added or record for later
          const colObj = columns.find((c) => c.name === fkField);
          if (colObj) {
            colObj.isForeignKey = true;
            colObj.references = { table: targetModel, column: targetCol };
          }
        }
        continue; // Skip relation virtual fields from table columns
      }

      // If it's a relation list (e.g. posts Post[]) skip from direct columns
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
    });
  }

  // Cross-link foreign keys that might have been marked after column creation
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
    dialect: 'postgresql',
    tables,
    relationships,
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

export function generateSqlDdl(doc: SchemaDocument, targetDialect?: 'postgresql' | 'mysql' | 'sqlite'): string {
  const dialect = targetDialect || doc.dialect;
  const statements: string[] = [];

  for (const table of doc.tables) {
    const colLines: string[] = [];
    const pkCols: string[] = [];

    for (const col of table.columns) {
      let typeStr = mapColumnTypeToDialect(col.type, dialect);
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
  }

  // Add foreign key constraints
  if (doc.relationships.length > 0) {
    statements.push('\n-- Foreign Key Constraints');
    for (const rel of doc.relationships) {
      if (dialect === 'sqlite') {
        // SQLite foreign keys are typically inline, but noted in comment
        statements.push(`-- SQLite foreign key: "${rel.fromTable}"("${rel.fromColumn}") REFERENCES "${rel.toTable}"("${rel.toColumn}")`);
      } else {
        const constraintName = `fk_${rel.fromTable}_${rel.fromColumn}`;
        statements.push(
          `ALTER TABLE "${rel.fromTable}" ADD CONSTRAINT "${constraintName}" FOREIGN KEY ("${rel.fromColumn}") REFERENCES "${rel.toTable}" ("${rel.toColumn}") ON DELETE CASCADE;`
        );
      }
    }
  }

  return statements.join('\n\n');
}

export function generatePrismaSchema(doc: SchemaDocument): string {
  const parts: string[] = [];

  parts.push(`datasource db {
  provider = "${doc.dialect === 'mysql' ? 'mysql' : doc.dialect === 'sqlite' ? 'sqlite' : 'postgresql'}"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}`);

  for (const table of doc.tables) {
    const fields: string[] = [];

    for (const col of table.columns) {
      const prismaType = mapColumnTypeToPrisma(col.type);
      const optionalSuffix = col.isNullable ? '?' : '';
      let attrs = '';

      if (col.isPrimaryKey) {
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

    // Add relations
    const outgoing = doc.relationships.filter((r) => r.fromTable === table.name);
    for (const rel of outgoing) {
      const relFieldName = rel.toTable.toLowerCase();
      fields.push(`  ${relFieldName.padEnd(16)} ${rel.toTable} @relation(fields: [${rel.fromColumn}], references: [${rel.toColumn}])`);
    }

    const incoming = doc.relationships.filter((r) => r.toTable === table.name);
    for (const rel of incoming) {
      const listFieldName = rel.fromTable.toLowerCase() + 's';
      fields.push(`  ${listFieldName.padEnd(16)} ${rel.fromTable}[]`);
    }

    parts.push(`model ${table.name} {\n${fields.join('\n')}\n}`);
  }

  return parts.join('\n\n');
}

export function generateDrizzleSchema(doc: SchemaDocument, dialect: 'postgresql' | 'mysql' | 'sqlite' = 'postgresql'): string {
  const imports: Set<string> = new Set();
  const tableDefinitions: string[] = [];

  if (dialect === 'postgresql') {
    imports.add('pgTable');
    imports.add('serial');
    imports.add('text');
    imports.add('integer');
    imports.add('boolean');
    imports.add('timestamp');
  } else if (dialect === 'mysql') {
    imports.add('mysqlTable');
    imports.add('serial');
    imports.add('varchar');
    imports.add('int');
    imports.add('boolean');
  } else {
    imports.add('sqliteTable');
    imports.add('integer');
    imports.add('text');
  }

  for (const table of doc.tables) {
    const colLines: string[] = [];

    for (const col of table.columns) {
      const cName = col.name;
      let colDef = '';

      if (dialect === 'postgresql') {
        if (col.isPrimaryKey) {
          colDef = `serial('${cName}').primaryKey()`;
        } else if (col.type.toLowerCase().includes('int')) {
          colDef = `integer('${cName}')`;
        } else if (col.type.toLowerCase().includes('bool')) {
          colDef = `boolean('${cName}')`;
        } else if (col.type.toLowerCase().includes('time') || col.type.toLowerCase().includes('date')) {
          colDef = `timestamp('${cName}')`;
        } else {
          colDef = `text('${cName}')`;
        }

        if (!col.isNullable && !col.isPrimaryKey) {
          colDef += '.notNull()';
        }
        if (col.isUnique && !col.isPrimaryKey) {
          colDef += '.unique()';
        }
      }

      colLines.push(`  ${cName}: ${colDef},`);
    }

    const tableNameFn = dialect === 'postgresql' ? 'pgTable' : dialect === 'mysql' ? 'mysqlTable' : 'sqliteTable';
    tableDefinitions.push(`export const ${table.name.toLowerCase()} = ${tableNameFn}('${table.name}', {\n${colLines.join('\n')}\n});`);
  }

  const importStatement = `import { ${Array.from(imports).join(', ')} } from 'drizzle-orm/${dialect === 'postgresql' ? 'pg-core' : dialect === 'mysql' ? 'mysql-core' : 'sqlite-core'}';\n\n`;
  return importStatement + tableDefinitions.join('\n\n');
}

export function generateEraserErdDsl(doc: SchemaDocument): string {
  const lines: string[] = ['// Generated by Calque Schema (Eraser DSL Parity)', ''];

  for (const table of doc.tables) {
    lines.push(`${table.name} {`);
    for (const col of table.columns) {
      const tags: string[] = [];
      if (col.isPrimaryKey) tags.push('pk');
      if (col.isForeignKey) tags.push('fk');
      if (col.isUnique) tags.push('unique');
      lines.push(`  ${col.name} ${col.type} ${tags.join(' ')}`.trimEnd());
    }
    lines.push('}');
    lines.push('');
  }

  if (doc.relationships.length > 0) {
    lines.push('// Relationships');
    for (const rel of doc.relationships) {
      const op = rel.cardinality === 'one-to-one' ? '<>' : rel.cardinality === 'one-to-many' ? '<' : '>';
      const label = rel.name ? ` [label: "${rel.name}"]` : '';
      lines.push(`${rel.fromTable}.${rel.fromColumn} ${op} ${rel.toTable}.${rel.toColumn}${label}`);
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

  for (const table of doc.tables) {
    lines.push(`Table ${table.name} {`);
    for (const col of table.columns) {
      const tags: string[] = [];
      if (col.isPrimaryKey) tags.push('pk');
      if (col.isUnique) tags.push('unique');
      if (!col.isNullable && !col.isPrimaryKey) tags.push('not null');
      if (col.defaultValue) tags.push(`default: \`${col.defaultValue}\``);
      const tagStr = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
      lines.push(`  ${col.name} ${col.type}${tagStr}`);
    }
    lines.push('}');
    lines.push('');
  }

  if (doc.relationships.length > 0) {
    for (const rel of doc.relationships) {
      const op = rel.cardinality === 'one-to-one' ? '-' : '>';
      lines.push(`Ref: ${rel.fromTable}.${rel.fromColumn} ${op} ${rel.toTable}.${rel.toColumn}`);
    }
  }

  return lines.join('\n');
}

function mapColumnTypeToDialect(rawType: string, dialect: 'postgresql' | 'mysql' | 'sqlite'): string {
  const lower = rawType.toLowerCase();
  if (lower.includes('serial')) return dialect === 'postgresql' ? 'SERIAL' : 'INTEGER AUTO_INCREMENT';
  if (lower.includes('uuid')) return dialect === 'postgresql' ? 'UUID' : 'VARCHAR(36)';
  if (lower.includes('int')) return dialect === 'sqlite' ? 'INTEGER' : 'INTEGER';
  if (lower.includes('bool')) return dialect === 'sqlite' ? 'INTEGER' : dialect === 'mysql' ? 'BOOLEAN' : 'BOOLEAN';
  if (lower.includes('text')) return 'TEXT';
  if (lower.includes('varchar') || lower.includes('string')) return dialect === 'sqlite' ? 'TEXT' : 'VARCHAR(255)';
  if (lower.includes('time') || lower.includes('date')) return dialect === 'sqlite' ? 'TEXT' : 'TIMESTAMP WITH TIME ZONE';
  return rawType.toUpperCase();
}

function mapColumnTypeToPrisma(rawType: string): string {
  const lower = rawType.toLowerCase();
  if (lower.includes('serial') || lower.includes('int')) return 'Int';
  if (lower.includes('uuid') || lower.includes('text') || lower.includes('varchar') || lower.includes('string')) return 'String';
  if (lower.includes('bool')) return 'Boolean';
  if (lower.includes('time') || lower.includes('date')) return 'DateTime';
  if (lower.includes('float') || lower.includes('double') || lower.includes('numeric')) return 'Float';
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
  driftScore: number; // 0 (completely drifted) to 100 (fully synchronized)
}

export function detectArchitectureDrift(
  diagramResources: InfraResource[],
  actualInfraResources: InfraResource[]
): DriftDiffResult {
  const diagramMap = new Map<string, InfraResource>();
  for (const r of diagramResources) {
    diagramMap.set(r.name.toLowerCase().trim(), r);
  }

  const infraMap = new Map<string, InfraResource>();
  for (const r of actualInfraResources) {
    infraMap.set(r.name.toLowerCase().trim(), r);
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
// 7. CLOUD COST REFERENCE BOM ESTIMATOR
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
  'aws-rds-db.t4g.micro': 12.5,
  'aws-rds-db.t4g.medium': 50.0,
  'aws-rds-db.r6g.large': 180.0,
  'aws-s3-standard': 23.0, // per TB estimated
  'aws-lambda': 5.0, // base baseline
  'aws-elasticache-redis': 35.0,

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
      if (node.type.includes('db') || node.type.includes('rds') || node.type.includes('sql')) unitRate = 45.0;
      else if (node.type.includes('lambda') || node.type.includes('function')) unitRate = 5.0;
      else if (node.type.includes('s3') || node.type.includes('storage')) unitRate = 20.0;
      else if (node.type.includes('redis') || node.type.includes('cache')) unitRate = 35.0;
      else unitRate = 25.0; // generic compute/node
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
  if (lower.includes('rds') || lower.includes('db')) return 'rds-db.t4g.micro';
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
  if (lower.includes('gateway') || lower.includes('vpc') || lower.includes('dns') || lower.includes('lb')) return 'network';
  return 'compute';
}

// ==========================================
// 8. CONVERTERS & CANVAS SERIALIZER
// ==========================================

export function convertSqlToEraserDsl(sql: string, dialect: 'postgresql' | 'mysql' | 'sqlite' = 'postgresql'): string {
  const doc = parseSqlDdl(sql, dialect);
  return generateEraserErdDsl(doc);
}

export function convertPrismaToEraserDsl(prismaCode: string): string {
  const doc = parsePrismaSchema(prismaCode);
  return generateEraserErdDsl(doc);
}

export function serializeElementsToSchemaDocument(elements: any[]): SchemaDocument {
  const tables: SchemaTable[] = [];
  const relationships: SchemaRelationship[] = [];

  const tableElements = elements.filter(
    (e) => !e.isDeleted && (e.shapeVariant === 'erd-table' || (e.type === 'table' && e.tableData))
  );

  const elIdToTableName = new Map<string, string>();

  for (const el of tableElements) {
    const rawName = (el.text || el.name || 'table').trim();
    elIdToTableName.set(el.id, rawName);

    const rows = el.tableData?.rows || [];
    const columns: SchemaColumn[] = [];

    // Header row is index 0: [Table, Type, Key]
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (!r || r.length === 0) continue;
      const colName = (r[0] || `col_${i}`).trim();
      const colType = (r[1] || 'text').trim();
      const tag = (r[2] || '').toUpperCase();

      columns.push({
        name: colName,
        type: colType,
        isPrimaryKey: tag.includes('PK'),
        isForeignKey: tag.includes('FK'),
        isUnique: tag.includes('UQ') || tag.includes('UNIQUE'),
        isNullable: !tag.includes('NOT NULL') && !tag.includes('PK'),
      });
    }

    tables.push({
      name: rawName,
      columns,
    });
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
    if (txt.includes('1:1') || txt.includes('1 : 1')) cardinality = 'one-to-one';
    else if (txt.includes('1:n') || txt.includes('1 : n')) cardinality = 'one-to-many';
    else if (txt.includes('n:m') || txt.includes('n : m')) cardinality = 'many-to-many';
    else if (arrow.startArrowhead === 'crowsfoot' && arrow.endArrowhead === 'crowsfoot') cardinality = 'many-to-many';
    else if (arrow.startArrowhead === 'crowsfoot') cardinality = 'many-to-one';
    else if (arrow.endArrowhead === 'crowsfoot') cardinality = 'one-to-many';

    relationships.push({
      id: arrow.id,
      fromTable,
      fromColumn: 'id',
      toTable,
      toColumn: 'id',
      cardinality,
      name: arrow.text,
    });
  }

  return {
    dialect: 'postgresql',
    tables,
    relationships,
  };
}

