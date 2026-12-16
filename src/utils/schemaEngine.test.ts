import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSqlDdl,
  parsePrismaSchema,
  parseEraserErdDsl,
  generateSqlDdl,
  generatePrismaSchema,
  generateDrizzleSchema,
  generateEraserErdDsl,
  generateMermaidErd,
  generateDbml,
  computeCrowsFootGlyph,
  computeTableFieldPort,
  detectArchitectureDrift,
  estimateCloudCost,
  convertSqlToEraserDsl,
  convertPrismaToEraserDsl,
  serializeElementsToSchemaDocument,
  SchemaDocument,
} from './schemaEngine';

describe('schemaEngine - SQL DDL Parser', () => {
  it('parses CREATE TABLE with primary key and foreign key references', () => {
    const sql = `
      CREATE TABLE users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE posts (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        title TEXT NOT NULL,
        content TEXT
      );
    `;

    const doc = parseSqlDdl(sql, 'postgresql');
    assert.equal(doc.tables.length, 2);

    const users = doc.tables.find((t) => t.name === 'users');
    assert.ok(users);
    assert.equal(users.columns.length, 3);
    assert.equal(users.columns[0].name, 'id');
    assert.equal(users.columns[0].isPrimaryKey, true);
    assert.equal(users.columns[1].name, 'email');
    assert.equal(users.columns[1].isUnique, true);
    assert.equal(users.columns[1].isNullable, false);

    const posts = doc.tables.find((t) => t.name === 'posts');
    assert.ok(posts);
    const userIdCol = posts.columns.find((c) => c.name === 'user_id');
    assert.ok(userIdCol);
    assert.equal(userIdCol.isForeignKey, true);
    assert.deepEqual(userIdCol.references, { table: 'users', column: 'id' });

    assert.equal(doc.relationships.length, 1);
    assert.equal(doc.relationships[0].fromTable, 'posts');
    assert.equal(doc.relationships[0].toTable, 'users');
    assert.equal(doc.relationships[0].cardinality, 'many-to-one');
  });

  it('parses ALTER TABLE ADD CONSTRAINT FOREIGN KEY', () => {
    const sql = `
      CREATE TABLE orders (
        id INT PRIMARY KEY,
        customer_id INT
      );
      CREATE TABLE customers (
        id INT PRIMARY KEY,
        name VARCHAR(100)
      );
      ALTER TABLE orders ADD CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id);
    `;

    const doc = parseSqlDdl(sql, 'postgresql');
    assert.equal(doc.tables.length, 2);
    assert.equal(doc.relationships.length, 1);
    assert.equal(doc.relationships[0].fromTable, 'orders');
    assert.equal(doc.relationships[0].toTable, 'customers');
  });
});

describe('schemaEngine - Prisma Schema Parser', () => {
  it('parses Prisma models, attributes, and relations', () => {
    const prisma = `
      model User {
        id        Int      @id @default(autoincrement())
        email     String   @unique
        posts     Post[]
      }

      model Post {
        id        Int      @id @default(autoincrement())
        title     String
        authorId  Int
        author    User     @relation(fields: [authorId], references: [id])
      }
    `;

    const doc = parsePrismaSchema(prisma);
    assert.equal(doc.tables.length, 2);

    const user = doc.tables.find((t) => t.name === 'User');
    assert.ok(user);
    assert.equal(user.columns.length, 2);
    assert.equal(user.columns[0].isPrimaryKey, true);
    assert.equal(user.columns[1].isUnique, true);

    const post = doc.tables.find((t) => t.name === 'Post');
    assert.ok(post);
    assert.equal(post.columns.length, 3); // id, title, authorId

    assert.equal(doc.relationships.length, 1);
    assert.equal(doc.relationships[0].fromTable, 'Post');
    assert.equal(doc.relationships[0].toTable, 'User');
    assert.equal(doc.relationships[0].fromColumn, 'authorId');
    assert.equal(doc.relationships[0].toColumn, 'id');
  });
});

describe('schemaEngine - Eraser ERD DSL Parser', () => {
  it('parses Eraser ERD syntax and relationship arrows', () => {
    const eraserDsl = `
      // Eraser ERD Sample
      users [icon: user] {
        id int pk
        email varchar unique
        org_id int fk
      }

      organizations {
        id int pk
        name varchar
      }

      users.org_id > organizations.id [label: "belongs to"]
    `;

    const doc = parseEraserErdDsl(eraserDsl);
    assert.equal(doc.tables.length, 2);

    const users = doc.tables.find((t) => t.name === 'users');
    assert.ok(users);
    assert.equal(users.columns[0].isPrimaryKey, true);
    assert.equal(users.columns[1].isUnique, true);
    assert.equal(users.columns[2].isForeignKey, true);

    assert.equal(doc.relationships.length, 1);
    assert.equal(doc.relationships[0].fromTable, 'users');
    assert.equal(doc.relationships[0].toTable, 'organizations');
    assert.equal(doc.relationships[0].cardinality, 'many-to-one');
    assert.equal(doc.relationships[0].name, 'belongs to');
  });
});

describe('schemaEngine - Code Generators', () => {
  const sampleDoc: SchemaDocument = {
    dialect: 'postgresql',
    tables: [
      {
        name: 'accounts',
        columns: [
          { name: 'id', type: 'serial', isPrimaryKey: true },
          { name: 'username', type: 'varchar(50)', isUnique: true, isNullable: false },
          { name: 'is_active', type: 'boolean', defaultValue: 'true' },
        ],
      },
      {
        name: 'profiles',
        columns: [
          { name: 'id', type: 'serial', isPrimaryKey: true },
          { name: 'account_id', type: 'integer', isForeignKey: true, isNullable: false },
          { name: 'bio', type: 'text', isNullable: true },
        ],
      },
    ],
    relationships: [
      {
        id: 'profiles_account_id_accounts_id',
        fromTable: 'profiles',
        fromColumn: 'account_id',
        toTable: 'accounts',
        toColumn: 'id',
        cardinality: 'many-to-one',
        name: 'owns',
      },
    ],
  };

  it('generates valid SQL DDL', () => {
    const sql = generateSqlDdl(sampleDoc, 'postgresql');
    assert.ok(sql.includes('CREATE TABLE "accounts"'));
    assert.ok(sql.includes('CREATE TABLE "profiles"'));
    assert.ok(sql.includes('ALTER TABLE "profiles" ADD CONSTRAINT "fk_profiles_account_id"'));
  });

  it('generates valid Prisma Schema', () => {
    const prisma = generatePrismaSchema(sampleDoc);
    assert.ok(prisma.includes('model accounts {'));
    assert.ok(prisma.includes('@id'));
    assert.ok(prisma.includes('@unique'));
    assert.ok(prisma.includes('@relation(fields: [account_id], references: [id])'));
  });

  it('generates valid Drizzle Schema', () => {
    const drizzle = generateDrizzleSchema(sampleDoc, 'postgresql');
    assert.ok(drizzle.includes("from 'drizzle-orm/pg-core'"));
    assert.ok(drizzle.includes("export const accounts = pgTable('accounts'"));
    assert.ok(drizzle.includes("serial('id').primaryKey()"));
  });

  it('generates valid Eraser ERD DSL', () => {
    const dsl = generateEraserErdDsl(sampleDoc);
    assert.ok(dsl.includes('accounts {'));
    assert.ok(dsl.includes('id serial pk'));
    assert.ok(dsl.includes('profiles.account_id > accounts.id [label: "owns"]'));
  });

  it('generates Mermaid ERD', () => {
    const mermaid = generateMermaidErd(sampleDoc);
    assert.ok(mermaid.startsWith('erDiagram'));
    assert.ok(mermaid.includes('accounts {'));
  });

  it('generates DBML', () => {
    const dbml = generateDbml(sampleDoc);
    assert.ok(dbml.includes('Table accounts {'));
    assert.ok(dbml.includes('Ref: profiles.account_id > accounts.id'));
  });
});

describe('schemaEngine - Crow’s Foot Connector & Geometry', () => {
  it('computes Crow’s foot glyphs for all 4 notations', () => {
    const notations = ['one-mandatory', 'one-optional', 'many-mandatory', 'many-optional'] as const;

    for (const notation of notations) {
      const glyph = computeCrowsFootGlyph(notation, 100, 100, 0);
      assert.ok(glyph.lines.length > 0, `Glyph for ${notation} must have lines`);
      if (notation.includes('optional')) {
        assert.ok(glyph.circle, `Optional notation ${notation} must have a circle`);
      }
    }
  });

  it('computes exact field port position within a table element', () => {
    const tableRect = {
      x: 50,
      y: 80,
      width: 220,
      height: 180,
      headerHeight: 40,
      rowHeight: 28,
    };

    const leftPort = computeTableFieldPort(tableRect, 1, 'left');
    assert.equal(leftPort.x, 50);
    assert.equal(leftPort.y, 80 + 40 + 28 + 14); // 162

    const rightPort = computeTableFieldPort(tableRect, 1, 'right');
    assert.equal(rightPort.x, 270);
    assert.equal(rightPort.y, 162);
  });
});

describe('schemaEngine - Architecture Drift Detector', () => {
  it('identifies added, removed, and drifted resources between diagram and infra', () => {
    const diagramNodes = [
      { id: '1', name: 'Web Server', type: 'ec2', config: { instanceType: 't4g.micro' } },
      { id: '2', name: 'Legacy Worker', type: 'ec2' },
      { id: '3', name: 'Primary DB', type: 'rds', config: { engine: 'postgres', version: '15' } },
    ];

    const actualInfra = [
      { id: 'a1', name: 'Web Server', type: 'ec2', config: { instanceType: 't4g.small' } }, // drifted config
      { id: 'a3', name: 'Primary DB', type: 'rds', config: { engine: 'postgres', version: '15' } }, // aligned
      { id: 'a4', name: 'Redis Cache', type: 'elasticache' }, // added in infra
    ];

    const result = detectArchitectureDrift(diagramNodes, actualInfra);

    assert.equal(result.addedInInfra.length, 1);
    assert.equal(result.addedInInfra[0].name, 'Redis Cache');

    assert.equal(result.removedFromInfra.length, 1);
    assert.equal(result.removedFromInfra[0].name, 'Legacy Worker');

    assert.equal(result.driftedConfig.length, 1);
    assert.equal(result.driftedConfig[0].name, 'Web Server');
    assert.equal(result.driftedConfig[0].changes[0].key, 'instanceType');

    assert.equal(result.aligned.length, 1);
    assert.equal(result.aligned[0].name, 'Primary DB');

    assert.ok(result.driftScore >= 0 && result.driftScore <= 100);
  });
});

describe('schemaEngine - Converters & Canvas Serialization', () => {
  it('converts SQL DDL directly into Eraser ERD DSL', () => {
    const sql = `
      CREATE TABLE departments (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL
      );
      CREATE TABLE employees (
        id SERIAL PRIMARY KEY,
        department_id INT REFERENCES departments(id),
        email VARCHAR(255) UNIQUE
      );
    `;
    const dsl = convertSqlToEraserDsl(sql);
    assert.ok(dsl.includes('departments {'));
    assert.ok(dsl.includes('employees {'));
    assert.ok(dsl.includes('employees.department_id > departments.id'));
  });

  it('converts Prisma schema directly into Eraser ERD DSL', () => {
    const prisma = `
      model Tenant {
        id   Int    @id
        slug String @unique
      }
      model Member {
        id       Int    @id
        tenantId Int
        tenant   Tenant @relation(fields: [tenantId], references: [id])
      }
    `;
    const dsl = convertPrismaToEraserDsl(prisma);
    assert.ok(dsl.includes('Tenant {'));
    assert.ok(dsl.includes('Member {'));
    assert.ok(dsl.includes('Member.tenantId > Tenant.id'));
  });

  it('serializes canvas ERD table elements into SchemaDocument', () => {
    const mockElements = [
      {
        id: 'el_users',
        type: 'table',
        shapeVariant: 'erd-table',
        text: 'users',
        tableData: {
          headerRow: true,
          rows: [
            ['users', 'Type', 'Key'],
            ['id', 'uuid', 'PK'],
            ['org_id', 'uuid', 'FK'],
            ['email', 'text', 'UQ'],
          ],
        },
      },
      {
        id: 'el_orgs',
        type: 'table',
        shapeVariant: 'erd-table',
        text: 'organizations',
        tableData: {
          headerRow: true,
          rows: [
            ['organizations', 'Type', 'Key'],
            ['id', 'uuid', 'PK'],
            ['title', 'text', 'NOT NULL'],
          ],
        },
      },
      {
        id: 'arrow_rel',
        type: 'arrow',
        text: '1:N',
        startBinding: { elementId: 'el_orgs' },
        endBinding: { elementId: 'el_users' },
        startArrowhead: 'bar',
        endArrowhead: 'crowsfoot',
      },
    ];

    const doc = serializeElementsToSchemaDocument(mockElements);
    assert.equal(doc.tables.length, 2);
    assert.equal(doc.tables[0].name, 'users');
    assert.equal(doc.tables[0].columns[0].isPrimaryKey, true);
    assert.equal(doc.tables[0].columns[1].isForeignKey, true);
    assert.equal(doc.tables[0].columns[2].isUnique, true);
    assert.equal(doc.relationships.length, 1);
    assert.equal(doc.relationships[0].fromTable, 'organizations');
    assert.equal(doc.relationships[0].toTable, 'users');
  });
});

describe('schemaEngine - Cloud Cost BOM Estimator', () => {
  it('calculates monthly and annual cost estimates with categorized items', () => {
    const nodes = [
      { id: 'n1', name: 'App EC2', type: 'aws-ec2-t4g.medium', count: 2 },
      { id: 'n2', name: 'Postgres RDS', type: 'aws-rds-db.t4g.micro', count: 1 },
      { id: 'n3', name: 'Asset S3', type: 'aws-s3-standard', count: 1 },
    ];

    const estimate = estimateCloudCost(nodes);

    assert.equal(estimate.items.length, 3);
    assert.ok(estimate.totalMonthly > 0);
    assert.equal(estimate.totalAnnual, Math.round(estimate.totalMonthly * 12 * 100) / 100);

    const ec2 = estimate.items.find((i) => i.id === 'n1');
    assert.ok(ec2);
    assert.equal(ec2.count, 2);
    assert.equal(ec2.category, 'compute');
  });
});


