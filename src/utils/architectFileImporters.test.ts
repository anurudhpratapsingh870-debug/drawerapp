import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectInfraFileFormat,
  importInfraFileToDsl,
  SAMPLE_OPENAPI_SPEC,
  SAMPLE_PRISMA_SCHEMA,
} from './architectFileImporters';

test('architectFileImporters detects and compiles Prisma schemas, SQL DDL, and .eraserdiagram into Calque DSL', () => {
  assert.equal(detectInfraFileFormat('schema.prisma', SAMPLE_PRISMA_SCHEMA), 'prisma');
  const prismaRes = importInfraFileToDsl('schema.prisma', SAMPLE_PRISMA_SCHEMA);
  assert.equal(prismaRes.format, 'prisma');
  assert.ok(prismaRes.nodeCount >= 6);
  assert.ok(prismaRes.connectionCount >= 3);
  assert.match(prismaRes.dslCode, /PrismaClient > PrimaryDatabase/);
  assert.match(prismaRes.dslCode, /Invoice > Subscription: @relation/);

  const sql = `
    CREATE TABLE organizations (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL
    );
    CREATE TABLE invoices (
      id UUID PRIMARY KEY,
      org_id UUID NOT NULL REFERENCES organizations(id),
      amount_cents INT NOT NULL
    );
  `;
  assert.equal(detectInfraFileFormat('migrations.sql', sql), 'sql-ddl');
  const sqlRes = importInfraFileToDsl('migrations.sql', sql);
  assert.equal(sqlRes.format, 'sql-ddl');
  assert.equal(sqlRes.nodeCount, 2);
  assert.equal(sqlRes.connectionCount, 1);
  assert.match(sqlRes.dslCode, /Invoices > Organizations: FK/);

  const eraser = `direction right\nGateway > AuthService: Verify JWT\nAuthService > PostgresDB: Query User`;
  assert.equal(detectInfraFileFormat('payments.eraserdiagram', eraser), 'eraserdiagram');
  const eraserRes = importInfraFileToDsl('payments.eraserdiagram', eraser);
  assert.equal(eraserRes.format, 'eraserdiagram');
  assert.equal(eraserRes.dslCode, eraser);

  assert.equal(detectInfraFileFormat('openapi.yaml', SAMPLE_OPENAPI_SPEC), 'openapi');
});
