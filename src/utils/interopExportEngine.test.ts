import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import { exportElementsToDrawioXml, exportElementsToMermaid } from './interopExportEngine';
import { parseDrawioXmlToElements } from './interoperabilityImporters';

test('exportElementsToDrawioXml produces valid uncompressed mxfile XML and round-trips cleanly', () => {
  const api = createExcalidrawElement({
    id: 'n_api',
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 180,
    height: 80,
    text: 'API Gateway',
    subtitle: 'Envoy',
    strokeColor: '#1d4ed8',
    backgroundColor: '#eff6ff',
  });
  const db = createExcalidrawElement({
    id: 'n_db',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 420,
    y: 100,
    width: 160,
    height: 90,
    text: 'PostgreSQL',
    strokeColor: '#059669',
    backgroundColor: '#ecfdf5',
  });
  const edge = createExcalidrawElement({
    id: 'e_1',
    type: 'arrow',
    x: 280,
    y: 140,
    width: 140,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 140, y: 0 },
    ],
    text: 'SQL',
    arrowRouting: 'elbow',
    startBinding: { elementId: api.id, focus: 0, gap: 4 },
    endBinding: { elementId: db.id, focus: 0, gap: 4 },
  });

  const xml = exportElementsToDrawioXml([api, db, edge], 'Payments Core');
  assert.match(xml, /<mxfile /);
  assert.match(xml, /name="Payments Core"/);
  assert.match(xml, /API Gateway/);
  assert.match(xml, /shape=cylinder3/);
  assert.match(xml, /edgeStyle=orthogonalEdgeStyle/);
  assert.match(xml, /value="SQL"/);

  // Round-trip via Velum's own draw.io XML importer
  const imported = parseDrawioXmlToElements(xml);
  assert.ok(
    imported.elements.length >= 3,
    `Expected >= 3 elements after round-trip, got ${imported.elements.length}`
  );
  assert.ok(imported.elements.some((el) => (el.text || '').includes('API Gateway')));
  assert.ok(imported.elements.some((el) => el.type === 'arrow'));
});

test('exportElementsToMermaid emits flowchart with subgraphs and typed shapes', () => {
  const frame = createExcalidrawElement({
    id: 'f_vpc',
    type: 'frame',
    frameName: 'Production VPC',
    x: 60,
    y: 60,
    width: 560,
    height: 240,
  });
  const check = createExcalidrawElement({
    id: 'n_check',
    type: 'diamond',
    x: 100,
    y: 110,
    width: 140,
    height: 90,
    text: 'Token Valid?',
  });
  const db = createExcalidrawElement({
    id: 'n_pg',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 360,
    y: 110,
    width: 160,
    height: 90,
    text: 'Ledger DB',
  });
  const flow = createExcalidrawElement({
    id: 'e_flow',
    type: 'arrow',
    x: 240,
    y: 155,
    width: 120,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 120, y: 0 },
    ],
    text: 'Commit',
    strokeStyle: 'dashed',
    startBinding: { elementId: check.id, focus: 0, gap: 4 },
    endBinding: { elementId: db.id, focus: 0, gap: 4 },
  });

  const res = exportElementsToMermaid([frame, check, db, flow], 'LR');
  assert.equal(res.diagramType, 'flowchart');
  assert.equal(res.nodeCount, 2);
  assert.equal(res.edgeCount, 1);
  assert.match(res.code, /^flowchart LR/);
  assert.match(res.code, /subgraph Production_VPC\["Production VPC"\]/);
  assert.match(res.code, /\{"Token Valid\?"\}/);
  assert.match(res.code, /\[\("Ledger DB"\)\]/);
  assert.match(res.code, /-\.->\|"Commit"\|/);
});

test('exportElementsToMermaid switches automatically to erDiagram for ERD tables', () => {
  const users = createExcalidrawElement({
    id: 't_users',
    type: 'rectangle',
    shapeVariant: 'erd-table',
    x: 80,
    y: 80,
    width: 220,
    height: 140,
    text: 'users',
    tableData: {
      headerRow: true,
      rows: [
        ['Column', 'Type', 'Key'],
        ['id', 'uuid', 'PK'],
        ['email', 'varchar', 'UK'],
      ],
    },
  });
  const orders = createExcalidrawElement({
    id: 't_orders',
    type: 'rectangle',
    shapeVariant: 'erd-table',
    x: 400,
    y: 80,
    width: 220,
    height: 140,
    text: 'orders',
    tableData: {
      headerRow: true,
      rows: [
        ['Column', 'Type', 'Key'],
        ['id', 'uuid', 'PK'],
        ['user_id', 'uuid', 'FK'],
      ],
    },
  });
  const rel = createExcalidrawElement({
    id: 'r_1',
    type: 'arrow',
    x: 300,
    y: 140,
    width: 100,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    text: 'places',
    endArrowhead: 'crowsfoot',
    startBinding: { elementId: users.id, focus: 0, gap: 4 },
    endBinding: { elementId: orders.id, focus: 0, gap: 4 },
  });

  const res = exportElementsToMermaid([users, orders, rel]);
  assert.equal(res.diagramType, 'erDiagram');
  assert.equal(res.nodeCount, 2);
  assert.equal(res.edgeCount, 1);
  assert.match(res.code, /^erDiagram/);
  assert.match(res.code, /USERS \{/);
  assert.match(res.code, /uuid id PK/);
  assert.match(res.code, /USERS \|\|--o\{ ORDERS : "places"/);
});
