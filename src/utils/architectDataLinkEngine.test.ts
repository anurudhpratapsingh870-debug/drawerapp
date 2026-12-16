import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  DEFAULT_CONDITIONAL_RULES,
  SAMPLE_TELEMETRY_CSV,
  applyDataLinkAndFormatting,
  exportArchitectureModelsToCsv,
  exportArchitectureModelsToJson,
  parseTelemetryDataInput,
} from './architectDataLinkEngine';
import {
  SAMPLE_OPENAPI_SPEC,
  detectInfraFileFormat,
  importInfraFileToDsl,
  parseOpenApiToDsl,
} from './architectFileImporters';
import { compileArchitectDslToElements } from './architectDslEngine';

test('parseTelemetryDataInput parses both CSV and JSON service telemetry payloads', () => {
  const csvRows = parseTelemetryDataInput(SAMPLE_TELEMETRY_CSV);
  assert.equal(csvRows.length, 6);
  assert.equal(csvRows[0].name, 'API Gateway');
  assert.equal(csvRows[0].owner, 'Edge Team');
  assert.equal(csvRows[0].latencyMs, 18);
  assert.equal(csvRows[3].status, 'degraded');

  const jsonPayload = JSON.stringify([
    { service: 'Billing API', team: 'Finance', p99_ms: 245, monthly_cost: 3200, health: 'healthy', sla: '99.96%' },
  ]);
  const jsonRows = parseTelemetryDataInput(jsonPayload);
  assert.equal(jsonRows.length, 1);
  assert.equal(jsonRows[0].name, 'Billing API');
  assert.equal(jsonRows[0].latencyMs, 245);
  assert.equal(jsonRows[0].costMonthly, 3200);
});

test('applyDataLinkAndFormatting binds telemetry and applies prioritized conditional formatting rules', () => {
  const gw = createExcalidrawElement({
    id: 'el_gw',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 100,
    y: 100,
    width: 200,
    height: 90,
    text: 'API Gateway',
  });
  const pg = createExcalidrawElement({
    id: 'el_pg',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 380,
    y: 100,
    width: 200,
    height: 90,
    text: 'PostgreSQL 16 Primary',
  });

  const rows = parseTelemetryDataInput(SAMPLE_TELEMETRY_CSV);
  const applied = applyDataLinkAndFormatting([gw, pg], rows, DEFAULT_CONDITIONAL_RULES);

  assert.equal(applied.matchedCount, 2);
  assert.equal(applied.formattedCount, 2);

  const nextGw = applied.elements.find((e) => e.id === 'el_gw')!;
  const nextPg = applied.elements.find((e) => e.id === 'el_pg')!;

  // API Gateway is healthy production with 99.99% SLA -> emerald SLA OK rule
  assert.equal(nextGw.ownerName, 'Edge Team');
  assert.equal(nextGw.statusTag, 'SLA OK');
  assert.equal(nextGw.strokeColor, '#059669');
  assert.equal(nextGw.dataMetrics?.latencyMs, 18);

  // PostgreSQL matched via fuzzy substring & is degraded -> crimson DEGRADED rule overrides latency/SLA
  assert.equal(nextPg.healthStatus, 'degraded');
  assert.equal(nextPg.statusTag, 'DEGRADED');
  assert.equal(nextPg.strokeColor, '#dc2626');
  assert.equal(nextPg.dataMetrics?.costMonthly, 4800);

  // CSV & JSON service registry export
  const csv = exportArchitectureModelsToCsv(applied.elements);
  assert.match(csv, /Name,Kind,Criticality,Status,Technology,Owner/);
  assert.match(csv, /API Gateway/);
  assert.match(csv, /Edge Team/);

  const json = JSON.parse(exportArchitectureModelsToJson(applied.elements, 'Core Platform'));
  assert.equal(json.boardTitle, 'Core Platform');
  assert.equal(json.totalAssets, 2);
});

test('OpenAPI 3.0 YAML and JSON specs detect, parse to DSL, and compile into canvas topology', () => {
  assert.equal(detectInfraFileFormat('payments-api.yaml', SAMPLE_OPENAPI_SPEC), 'openapi');

  const yamlRes = parseOpenApiToDsl(SAMPLE_OPENAPI_SPEC, 'payments-api.yaml');
  assert.equal(yamlRes.format, 'openapi');
  assert.ok(yamlRes.dslCode.includes('APIGateway'));
  assert.ok(yamlRes.dslCode.includes('Payments') || yamlRes.dslCode.includes('Ledger'));

  const compiled = compileArchitectDslToElements(yamlRes.dslCode);
  assert.ok(compiled.elements.length >= 6, `Expected >= 6 compiled OpenAPI nodes/edges, got ${compiled.elements.length}`);

  const openApiJson = JSON.stringify({
    openapi: '3.0.3',
    info: { title: 'Orders API', version: '2.0.0' },
    servers: [{ url: 'https://api.orders.dev' }],
    paths: {
      '/v1/orders': { get: { tags: ['Orders'] }, post: { tags: ['Orders'] } },
      '/v1/shipments': { get: { tags: ['Fulfillment'] } },
    },
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } },
      schemas: { Order: { type: 'object' }, Shipment: { type: 'object' } },
    },
  });

  const jsonRes = importInfraFileToDsl('openapi.json', openApiJson);
  assert.equal(jsonRes.format, 'openapi');
  assert.ok(jsonRes.dslCode.includes('Orders'));
  assert.ok(jsonRes.dslCode.includes('Fulfillment'));
});

test('applyDataLinkAndFormatting skips structural boundaries and avoids false substring collisions like Edge vs Ledger', () => {
  const edgeBoundary = createExcalidrawElement({
    id: 'el_edge_vpc',
    type: 'rectangle',
    shapeVariant: 'vpc-boundary',
    x: 0,
    y: 0,
    width: 600,
    height: 400,
    text: 'Edge',
  });
  const edgeCard = createExcalidrawElement({
    id: 'el_edge_node',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 80,
    y: 80,
    width: 180,
    height: 80,
    text: 'Edge',
  });
  const ledgerNode = createExcalidrawElement({
    id: 'el_ledger',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 320,
    y: 80,
    width: 200,
    height: 80,
    text: 'Ledger Service',
  });

  const rows = parseTelemetryDataInput(SAMPLE_TELEMETRY_CSV);
  const applied = applyDataLinkAndFormatting([edgeBoundary, edgeCard, ledgerNode], rows, DEFAULT_CONDITIONAL_RULES);

  assert.equal(applied.matchedCount, 1);
  assert.equal(applied.elements.find((e) => e.id === 'el_edge_vpc')?.dataMetrics, undefined);
  assert.equal(applied.elements.find((e) => e.id === 'el_edge_node')?.dataMetrics, undefined);
  assert.equal(applied.elements.find((e) => e.id === 'el_ledger')?.ownerName, 'Core Payments');
});

