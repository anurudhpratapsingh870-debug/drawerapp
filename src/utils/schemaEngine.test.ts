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
  extractBillableCloudNodes,
  extractDataDictionaryRows,
  generateTerraformHcl,
  isBillableInfraElement,
  parseInfraDefinitionForDrift,
  convertSqlToEraserDsl,
  convertPrismaToEraserDsl,
  serializeElementsToSchemaDocument,
  computeSchemaDiffMigration,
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

  it('excludes frames, VPC zones, legends, status pills, ERD tables, and actors from BOM', () => {
    const canvasEls = [
      { id: 'f1', type: 'frame', text: 'Slide 1' },
      { id: 'z1', type: 'rectangle', shapeVariant: 'vpc-boundary', text: 'VPC · 10.0.0.0/16' },
      { id: 'leg1', type: 'table', shapeVariant: 'legend-card', text: 'Legend' },
      { id: 'erd1', type: 'table', shapeVariant: 'erd-table', text: 'users' },
      { id: 'usr1', type: 'rectangle', iconKey: 'user', text: 'Browser Client' },
      { id: 'sla1', type: 'rectangle', shapeVariant: 'sla-pill', text: '99.99%' },
      { id: 'svc1', type: 'rectangle', iconKey: 'gateway', text: 'API Gateway', subtitle: 'Envoy' },
      { id: 'db1', type: 'rectangle', iconKey: 'postgres', text: 'Primary Store', subtitle: 'PostgreSQL 16 · HA' },
    ];
    assert.equal(isBillableInfraElement(canvasEls[0]), false);
    assert.equal(isBillableInfraElement(canvasEls[1]), false);
    assert.equal(isBillableInfraElement(canvasEls[2]), false);
    assert.equal(isBillableInfraElement(canvasEls[3]), false);
    assert.equal(isBillableInfraElement(canvasEls[4]), false);
    assert.equal(isBillableInfraElement(canvasEls[5]), false);
    assert.equal(isBillableInfraElement(canvasEls[6]), true);
    assert.equal(isBillableInfraElement(canvasEls[7]), true);

    const billable = extractBillableCloudNodes(canvasEls);
    assert.equal(billable.length, 2);
    assert.deepEqual(
      billable.map((b) => b.name),
      ['API Gateway', 'Primary Store']
    );
  });
});

describe('schemaEngine - Prisma/Drizzle Relation Semantics, Drift HCL, Terraform & Dictionary', () => {
  it('places @relation on child FK table only and avoids double pluralization like userss', () => {
    const doc: SchemaDocument = {
      dialect: 'postgresql',
      tables: [
        { name: 'users', columns: [{ name: 'id', type: 'uuid', isPrimaryKey: true }] },
        {
          name: 'orders',
          columns: [
            { name: 'id', type: 'uuid', isPrimaryKey: true },
            { name: 'userId', type: 'uuid', isForeignKey: true, isNullable: false },
          ],
        },
      ],
      relationships: [
        {
          id: 'rel_1',
          fromTable: 'users',
          fromColumn: 'id',
          toTable: 'orders',
          toColumn: 'userId',
          cardinality: 'one-to-many',
        },
      ],
    };

    const prisma = generatePrismaSchema(doc);
    assert.ok(!prisma.includes('userss'), 'Must not produce double-pluralized back-relation "userss"');
    const ordersBlock = prisma.split('model orders {')[1]?.split('}')[0] || '';
    const usersBlock = prisma.split('model users {')[1]?.split('}')[0] || '';
    assert.ok(ordersBlock.includes('@relation(fields: [userId], references: [id])'));
    assert.ok(!usersBlock.includes('@relation(fields:'));

    const drizzlePg = generateDrizzleSchema(doc, 'postgresql');
    assert.ok(drizzlePg.includes('orders'));
    assert.ok(drizzlePg.includes('.references(() => users.id)'));
    assert.ok(drizzlePg.indexOf('export const users') < drizzlePg.indexOf('export const orders'));

    const drizzleMysql = generateDrizzleSchema(doc, 'mysql');
    assert.ok(drizzleMysql.includes("from 'drizzle-orm/mysql-core'"));
    assert.ok(drizzleMysql.includes('.references(() => users.id)'));

    const drizzleSqlite = generateDrizzleSchema(doc, 'sqlite');
    assert.ok(drizzleSqlite.includes("from 'drizzle-orm/sqlite-core'"));
    assert.ok(drizzleSqlite.includes('.references(() => users.id)'));
  });

  it('parses Terraform HCL .tf resources and reports syntax errors clearly', () => {
    const tf = `
      resource "aws_db_instance" "primary_store" {
        engine = "postgres"
        instance_class = "db.t4g.medium"
        tags = {
          Name = "Primary Store"
        }
      }
      resource "aws_ecs_service" "auth_svc" {
        name = "Auth Service"
      }
    `;
    const parsed = parseInfraDefinitionForDrift(tf);
    assert.equal(parsed.format, 'terraform');
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.resources.length, 2);
    assert.equal(parsed.resources[0].name, 'Primary Store');
    assert.equal(parsed.resources[0].config?.engine, 'postgres');

    const bad = parseInfraDefinitionForDrift('{ invalid json');
    assert.ok(bad.error);
  });

  it('generates Terraform HCL resources and extracts column-level Data Dictionary rows', () => {
    const els = [
      { id: 'vpc1', type: 'rectangle', shapeVariant: 'vpc-boundary', text: 'Prod VPC' },
      { id: 'db1', type: 'rectangle', iconKey: 'postgres', text: 'Ledger DB', subtitle: 'PostgreSQL 16' },
      {
        id: 'tbl_orders',
        type: 'table',
        shapeVariant: 'erd-table',
        text: 'orders',
        tableData: {
          headerRow: true,
          rows: [
            ['orders', 'Type', 'Key'],
            ['id', 'uuid', 'PK'],
            ['user_id', 'uuid', 'FK'],
          ],
        },
      },
      {
        id: 'tbl_users',
        type: 'table',
        shapeVariant: 'erd-table',
        text: 'users',
        tableData: {
          headerRow: true,
          rows: [
            ['users', 'Type', 'Key'],
            ['id', 'uuid', 'PK'],
          ],
        },
      },
      {
        id: 'rel1',
        type: 'arrow',
        startBinding: { elementId: 'tbl_users' },
        endBinding: { elementId: 'tbl_orders' },
        startArrowhead: 'one-mandatory',
        endArrowhead: 'many-mandatory',
      },
    ];

    const hcl = generateTerraformHcl(els, 'Ledger');
    assert.ok(hcl.includes('resource "aws_vpc" "prod_vpc"'));
    assert.ok(hcl.includes('resource "aws_db_instance" "ledger_db"'));

    const dict = extractDataDictionaryRows(els);
    assert.equal(dict.length, 3);
    const fkRow = dict.find((r) => r.tableName === 'orders' && r.columnName === 'user_id');
    assert.ok(fkRow);
    assert.equal(fkRow.isForeignKey, true);
    assert.equal(fkRow.referencesTarget, 'users.id');
  });

  it('emits optional Prisma relations on nullable FKs and disambiguates multiple FKs to the same parent', () => {
    const doc = {
      dialect: 'postgresql' as const,
      tables: [
        { name: 'users', columns: [{ name: 'id', type: 'uuid', isPrimaryKey: true }] },
        {
          name: 'api_keys',
          columns: [
            { name: 'id', type: 'uuid', isPrimaryKey: true },
            { name: 'created_by', type: 'uuid', isForeignKey: true, isNullable: false },
            { name: 'revoked_by', type: 'uuid', isForeignKey: true, isNullable: true },
          ],
        },
      ],
      relationships: [
        {
          id: 'rel_creator',
          fromTable: 'users',
          fromColumn: 'id',
          toTable: 'api_keys',
          toColumn: 'created_by',
          cardinality: 'one-to-many' as const,
          onDelete: 'CASCADE' as const,
        },
        {
          id: 'rel_revoker',
          fromTable: 'users',
          fromColumn: 'id',
          toTable: 'api_keys',
          toColumn: 'revoked_by',
          cardinality: 'one-to-many' as const,
          onDelete: 'SET NULL' as const,
        },
      ],
    };

    const prisma = generatePrismaSchema(doc, 'mysql');
    assert.ok(prisma.includes('provider = "mysql"'));
    const apiKeysBlock = prisma.split('model api_keys {')[1]?.split('}')[0] || '';
    const usersBlock = prisma.split('model users {')[1]?.split('}')[0] || '';
    // Nullable FK must emit optional relation (`users?`) and onDelete: SetNull
    assert.ok(apiKeysBlock.includes('users?'));
    assert.ok(apiKeysBlock.includes('onDelete: Cascade'));
    assert.ok(apiKeysBlock.includes('onDelete: SetNull'));
    // Multiple FKs to same model must use distinct named @relation(...) tags on both sides
    const relNames = apiKeysBlock.match(/@relation\("([^"]+)"/g) || [];
    assert.equal(relNames.length, 2);
    assert.notEqual(relNames[0], relNames[1]);
    assert.ok(usersBlock.includes(relNames[0].replace('@relation("', '').replace('"', '')));
    assert.ok(usersBlock.includes(relNames[1].replace('@relation("', '').replace('"', '')));
  });

  it('classifies subnet vpc-boundary zones as aws_subnet referencing enclosing aws_vpc in Terraform HCL', () => {
    const els = [
      { id: 'vpc_main', type: 'rectangle', shapeVariant: 'vpc-boundary', text: 'Production VPC', x: 0, y: 0, width: 800, height: 600 },
      { id: 'sub_pub', type: 'rectangle', shapeVariant: 'vpc-boundary', text: 'Public Subnet 10.0.10.0/24', x: 40, y: 80, width: 320, height: 220 },
      { id: 'sub_priv', type: 'rectangle', shapeVariant: 'vpc-boundary', text: 'Private Subnet AZ-A', x: 400, y: 80, width: 320, height: 220 },
      { id: 'alb1', type: 'rectangle', iconKey: 'balancer', text: 'Edge ALB', x: 80, y: 120, width: 160, height: 70 },
    ];

    const hcl = generateTerraformHcl(els, 'NetworkTopology');
    const vpcCount = (hcl.match(/resource "aws_vpc"/g) || []).length;
    assert.equal(vpcCount, 1);
    assert.ok(hcl.includes('resource "aws_subnet" "public_subnet_10_0_10_0_24"'));
    assert.ok(hcl.includes('vpc_id                  = aws_vpc.production_vpc.id'));
    assert.ok(hcl.includes('cidr_block              = "10.0.10.0/24"'));
    assert.ok(hcl.includes('map_public_ip_on_launch = true'));
    assert.ok(hcl.includes('resource "aws_subnet" "private_subnet_az_a"'));
    assert.ok(hcl.includes('map_public_ip_on_launch = false'));
    assert.ok(hcl.includes('resource "aws_lb" "edge_alb"'));
  });

  it('parses and emits SQL CREATE INDEX, ON DELETE CASCADE, enums, and ALTER TABLE migration diffs', () => {
    const baseSql = `
      CREATE TYPE order_status AS ENUM ('pending', 'paid');
      CREATE TABLE users (
        id uuid PRIMARY KEY,
        email text NOT NULL UNIQUE
      );
      CREATE TABLE orders (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status order_status NOT NULL
      );
      CREATE INDEX idx_orders_user ON orders (user_id);
    `;
    const baseDoc = parseSqlDdl(baseSql, 'postgresql');
    assert.equal(baseDoc.enums?.[0]?.name, 'order_status');
    assert.equal(baseDoc.relationships[0]?.onDelete, 'CASCADE');
    assert.equal(baseDoc.tables.find((t) => t.name === 'orders')?.indexes?.[0]?.name, 'idx_orders_user');

    const generatedSql = generateSqlDdl(baseDoc, 'postgresql');
    assert.ok(generatedSql.includes('ON DELETE CASCADE'));
    assert.ok(generatedSql.includes('CREATE INDEX "idx_orders_user"'));

    const drizzlePg = generateDrizzleSchema(baseDoc, 'postgresql');
    assert.ok(drizzlePg.includes('pgEnum('));
    assert.ok(drizzlePg.includes("onDelete: 'cascade'"));
    assert.ok(drizzlePg.includes('idx_orders_user'));

    const dbml = generateDbml(baseDoc);
    assert.ok(dbml.includes('Enum order_status'));
    assert.ok(dbml.includes('delete: cascade'));
    assert.ok(dbml.includes('Indexes {'));

    const targetSql = `
      CREATE TABLE users (
        id uuid PRIMARY KEY,
        email text NOT NULL UNIQUE,
        full_name text
      );
      CREATE TABLE orders (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status text NOT NULL
      );
      CREATE TABLE audit_logs (
        id uuid PRIMARY KEY,
        actor_id uuid
      );
    `;
    const targetDoc = parseSqlDdl(targetSql, 'postgresql');
    const diff = computeSchemaDiffMigration(baseDoc, targetDoc, 'postgresql');
    assert.ok(diff.includes('ALTER TABLE "users" ADD COLUMN "full_name"'));
    assert.ok(diff.includes('CREATE TABLE "audit_logs"'));
  });
});


