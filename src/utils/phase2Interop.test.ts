import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement, parseMermaidToExcalidraw } from './excalidrawEngine';
import {
  slugifyMermaidId,
  isHelperTipOrSticky,
  serializeElementsToMermaid,
  validateMermaidSyntax,
  exportBoardToMarkdownRFC,
  syncMermaidPreservingPositions,
} from './mermaidSync';
import { parseSQLDDLToElements, parsePrismaSchemaToElements } from './structuredParsers';
import {
  parseExcalidrawFileEnhanced,
  parseDrawioXmlToElements,
  importAnyDeveloperFile,
} from './interoperabilityImporters';
import {
  applyAIGenerateResponse,
  buildElementsFromPhotoAnalysis,
  applyAuditSuggestedFix,
  applyWorkshopSynthesis,
} from './aiCanvasBuilders';
import { SceneDocument } from '../types/excalidraw';

test('slugifyMermaidId produces clean lowercase snake_case without partial truncated fragments', () => {
  assert.equal(slugifyMermaidId('Slide 1 · Edge & Core Services', 1), 'slide_1_edge_core_services');
  assert.equal(slugifyMermaidId('Event Mesh / Kafka', 2), 'event_mesh_kafka');
  assert.equal(slugifyMermaidId('123 Leading Digits', 3), 'n_3_123_leading_digits');
  const longId = slugifyMermaidId('Authentication Gateway And Rate Limiter Middleware Service', 4, 28);
  assert.ok(longId.length <= 28);
  assert.ok(!longId.endsWith('_'));
  assert.equal(longId, 'authentication_gateway_and');
});

test('serializeElementsToMermaid excludes Quick Tip sticky notes by default and emits clean subgraph IDs', () => {
  const frame = createExcalidrawElement({
    id: 'frame_1',
    type: 'frame',
    frameName: 'Slide 1 · Edge & Core Services',
    x: 40,
    y: 40,
    width: 600,
    height: 360,
  });
  const gateway = createExcalidrawElement({
    id: 'node_gw',
    type: 'rectangle',
    x: 80,
    y: 120,
    width: 160,
    height: 72,
    text: 'API Gateway',
  });
  const mesh = createExcalidrawElement({
    id: 'node_mesh',
    type: 'rectangle',
    x: 360,
    y: 120,
    width: 160,
    height: 72,
    text: 'Event Mesh',
  });
  const tipSticky = createExcalidrawElement({
    id: 'sticky_tip_1',
    type: 'sticky',
    x: 700,
    y: 120,
    width: 180,
    height: 140,
    text: 'Quick Tip\nDouble-click any node to edit',
  });
  const arrow = createExcalidrawElement({
    id: 'arrow_1',
    type: 'arrow',
    x: 240,
    y: 156,
    width: 120,
    height: 0,
    text: 'gRPC',
    startBinding: { elementId: gateway.id, focus: 0, gap: 4, port: 'right' },
    endBinding: { elementId: mesh.id, focus: 0, gap: 4, port: 'left' },
  });

  const els = [frame, gateway, mesh, tipSticky, arrow];
  assert.equal(isHelperTipOrSticky(tipSticky), true);

  const mmdClean = serializeElementsToMermaid(els);
  assert.ok(mmdClean.includes('subgraph slide_1_edge_core_services["Slide 1 · Edge & Core Services"]'));
  assert.ok(!mmdClean.includes('SG_'));
  assert.ok(!mmdClean.includes('Quick Tip'));
  assert.ok(!mmdClean.includes('sticky_tip_1'));
  assert.ok(mmdClean.includes('api_gateway["API Gateway"]'));
  assert.ok(mmdClean.includes('api_gateway -->|"gRPC"| event_mesh'));

  // Toggling excludeStickiesAndTips false includes the sticky note
  const mmdWithSticky = serializeElementsToMermaid(els, { excludeStickiesAndTips: false });
  assert.ok(mmdWithSticky.includes('Quick Tip'));

  // Markdown RFC also excludes Quick Tip by default
  const scene: SceneDocument = {
    id: 'scene_1',
    title: 'Core Architecture',
    folderId: 'root',
    tags: [],
    isFavorite: false,
    author: 'Tester',
    collaboratorsCount: 1,
    comments: [],
    elements: els,
    appState: {
      viewBackgroundColor: '#F7F8FA',
      theme: 'light',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      roughBowing: 1,
      hachureGap: 6,
      viewModeEnabled: false,
      zenModeEnabled: false,
      complexityMode: 'pro',
    },
    updatedAt: '2026-12-11T00:00:00Z',
  };
  const rfc = exportBoardToMarkdownRFC(scene, 'SaaS Backend');
  assert.ok(rfc.includes('```mermaid'));
  assert.ok(!rfc.includes('Quick Tip'));
});

test('validateMermaidSyntax catches syntax mistakes without throwing', () => {
  const valid = validateMermaidSyntax('flowchart LR\n  api["API"] --> db[("Postgres")]');
  assert.equal(valid.valid, true);
  assert.equal(valid.errors.length, 0);
  assert.equal(valid.edgeCount, 1);

  const broken = validateMermaidSyntax('sequenceDiagram?\n  subgraph core\n  a["Unclosed -->');
  assert.equal(broken.valid, false);
  assert.ok(broken.errors.length >= 3);
});

test('syncMermaidPreservingPositions keeps custom XY coordinates across label edits & additions', () => {
  const customGw = createExcalidrawElement({
    id: 'mermaid_node_api_gateway',
    type: 'rectangle',
    x: 420,
    y: 515,
    width: 210,
    height: 84,
    text: 'API Gateway',
  });
  const customDb = createExcalidrawElement({
    id: 'mermaid_node_primary_db',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 860,
    y: 515,
    width: 190,
    height: 92,
    text: 'Primary DB',
  });
  const helperTip = createExcalidrawElement({
    id: 'sticky_tip_1',
    type: 'sticky',
    x: 40,
    y: 40,
    width: 160,
    height: 120,
    text: 'Quick Tip: Keep notes separate',
  });

  const updatedMermaid = `flowchart LR
  api_gateway["Edge API Gateway v2"]
  primary_db[("Primary DB")]
  redis_cache["Redis Cache"]
  api_gateway --> primary_db
  api_gateway --> redis_cache`;

  const synced = syncMermaidPreservingPositions(
    updatedMermaid,
    [customGw, customDb, helperTip],
    parseMermaidToExcalidraw,
    { preserveExcludedNotes: true }
  );

  const gwAfter = synced.find((e) => e.id === 'mermaid_node_api_gateway');
  const dbAfter = synced.find((e) => e.id === 'mermaid_node_primary_db');
  const tipAfter = synced.find((e) => e.id === 'sticky_tip_1');
  const redisAfter = synced.find((e) => (e.text || '').includes('Redis Cache'));

  assert.ok(gwAfter);
  assert.equal(gwAfter.x, 420);
  assert.equal(gwAfter.y, 515);
  assert.equal(gwAfter.text, 'Edge API Gateway v2');

  assert.ok(dbAfter);
  assert.equal(dbAfter.x, 860);
  assert.equal(dbAfter.y, 515);
  assert.equal(dbAfter.shapeVariant, 'cylinder');

  assert.ok(tipAfter, 'Excluded helper sticky should be preserved');
  assert.ok(redisAfter, 'Newly added Mermaid node should be created');
});

test('SQL DDL and Prisma parsers generate multi-row erd-table cards with PK/FK/UQ and cardinality', () => {
  const sql = `
    CREATE TABLE users (
      id UUID PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE
    );
    CREATE TABLE sessions (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id),
      token VARCHAR(128) UNIQUE
    );
  `;
  const sqlEls = parseSQLDDLToElements(sql, { x: 100, y: 100 }, 'light');
  const erdCards = sqlEls.filter((e) => e.shapeVariant === 'erd-table');
  const fkArrows = sqlEls.filter((e) => e.type === 'arrow');
  assert.equal(erdCards.length, 2);
  assert.equal(fkArrows.length, 1);
  assert.equal(erdCards[0].tableData?.rows[1][2], 'PK');
  assert.equal(erdCards[0].tableData?.rows[2][2], 'UQ');
  assert.equal(fkArrows[0].startArrowhead, 'crowsfoot');
  assert.equal(fkArrows[0].endArrowhead, 'bar');

  const prisma = `
    model Account {
      id String @id @default(cuid())
      email String @unique
      profile Profile?
    }
    model Profile {
      id String @id @default(cuid())
      accountId String @unique
      account Account @relation(fields: [accountId], references: [id])
    }
  `;
  const prismaEls = parsePrismaSchemaToElements(prisma, { x: 80, y: 80 }, 'dark');
  const prismaCards = prismaEls.filter((e) => e.shapeVariant === 'erd-table');
  const oneToOne = prismaEls.find((e) => e.type === 'arrow');
  assert.equal(prismaCards.length, 2);
  assert.ok(oneToOne);
  assert.equal(oneToOne.startArrowhead, 'bar');
  assert.equal(oneToOne.endArrowhead, 'bar');
  assert.ok((oneToOne.text || '').includes('1:1'));
});

test('Enhanced .excalidraw and .drawio XML importers preserve shapes, merged labels, and bindings', () => {
  const rawExcalidraw = JSON.stringify({
    type: 'excalidraw',
    version: 2,
    elements: [
      { id: 'box_a', type: 'rectangle', x: 100, y: 100, width: 180, height: 80, strokeColor: '#1E293B', backgroundColor: '#EEF2FF' },
      { id: 'txt_a', type: 'text', containerId: 'box_a', text: 'Auth Service', x: 120, y: 130, width: 120, height: 24 },
      { id: 'box_b', type: 'ellipse', x: 400, y: 100, width: 140, height: 80 },
      { id: 'txt_b', type: 'text', containerId: 'box_b', text: 'User DB', x: 420, y: 130, width: 100, height: 24 },
      {
        id: 'arr_ab',
        type: 'arrow',
        x: 280,
        y: 140,
        width: 120,
        height: 0,
        points: [[0, 0], [120, 0]],
        startBinding: { elementId: 'box_a', focus: 0, gap: 4 },
        endBinding: { elementId: 'box_b', focus: 0, gap: 4 },
        endArrowhead: 'triangle',
      },
    ],
  });

  const exRes = parseExcalidrawFileEnhanced(rawExcalidraw);
  assert.equal(exRes.shapeCount, 2);
  assert.equal(exRes.arrowCount, 1);
  const boxA = exRes.elements.find((e) => e.id === 'box_a');
  const arrAB = exRes.elements.find((e) => e.id === 'arr_ab');
  assert.equal(boxA?.text, 'Auth Service');
  assert.equal(arrAB?.startBinding?.elementId, 'box_a');
  assert.equal(arrAB?.endBinding?.elementId, 'box_b');

  const drawioXml = `<?xml version="1.0" encoding="UTF-8"?>
  <mxfile><diagram name="Checkout"><mxGraphModel><root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <mxCell id="n1" value="&lt;b&gt;Edge Router&lt;/b&gt;&lt;br&gt;TLS" style="rounded=1;whiteSpace=wrap;fillColor=#dae8fc;strokeColor=#6c8ebf;" vertex="1" parent="1">
      <mxGeometry x="80" y="100" width="160" height="70" as="geometry"/>
    </mxCell>
    <mxCell id="n2" value="Ledger DB" style="shape=cylinder3;whiteSpace=wrap;fillColor=#d5e8d4;strokeColor=#82b366;" vertex="1" parent="1">
      <mxGeometry x="380" y="95" width="140" height="80" as="geometry"/>
    </mxCell>
    <mxCell id="e1" value="Queries" style="edgeStyle=orthogonalEdgeStyle;dashed=1;endArrow=classic;" edge="1" parent="1" source="n1" target="n2">
      <mxGeometry relative="1" as="geometry"/>
    </mxCell>
  </root></mxGraphModel></diagram></mxfile>`;

  const dioRes = parseDrawioXmlToElements(drawioXml, { x: 40, y: 40 }, 'light');
  assert.equal(dioRes.shapeCount, 2);
  assert.equal(dioRes.arrowCount, 1);
  const edgeRouter = dioRes.elements.find((e) => (e.text || '').includes('Edge Router'));
  const ledgerDb = dioRes.elements.find((e) => (e.text || '').includes('Ledger DB'));
  const edge = dioRes.elements.find((e) => e.type === 'arrow');
  assert.ok(edgeRouter);
  assert.ok(!edgeRouter.text?.includes('<b>'));
  assert.equal(ledgerDb?.shapeVariant, 'cylinder');
  assert.equal(edge?.strokeStyle, 'dashed');
  assert.equal(edge?.startBinding?.elementId, edgeRouter.id);
  assert.equal(edge?.endBinding?.elementId, ledgerDb?.id);

  // Unified importer dispatch
  const unified = importAnyDeveloperFile('arch.drawio', drawioXml, { x: 0, y: 0 }, 'light');
  assert.equal(unified.format, 'drawio');
  assert.equal(unified.elements.length, 3);
});

test('AI canvas builders preserve coordinates on edit, extract photo shapes, apply audit fixes & synthesize stickies', () => {
  const existingGw = createExcalidrawElement({
    id: 'gw_1',
    type: 'rectangle',
    x: 200,
    y: 200,
    width: 180,
    height: 80,
    text: 'API Gateway',
  });
  const existingDb = createExcalidrawElement({
    id: 'db_1',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 540,
    y: 200,
    width: 160,
    height: 80,
    text: 'Orders DB',
  });

  const edited = applyAIGenerateResponse(
    {
      title: 'Add Redis',
      summary: 'Added Redis cache beside Orders DB',
      mode: 'edit',
      newNodes: [
        { id: 'redis_new', label: 'Redis Cache', subtitle: 'Cluster', kind: 'cache', iconKey: 'redis', colorToken: 'rose' },
      ],
      newEdges: [{ from: 'gw_1', to: 'redis_new', label: 'Read-Through', routing: 'elbow' }],
    },
    [existingGw, existingDb],
    { workspaceMode: 'pro', direction: 'LR', roughness: 0, fillStyle: 'solid', theme: 'light' }
  );

  const gwAfter = edited.elements.find((e) => e.id === 'gw_1');
  const redisEl = edited.elements.find((e) => (e.text || '').includes('Redis Cache'));
  assert.equal(gwAfter?.x, 200);
  assert.equal(gwAfter?.y, 200);
  assert.ok(redisEl);
  assert.equal(edited.elements.filter((e) => e.type === 'arrow').length, 1);

  const photoEls = buildElementsFromPhotoAnalysis(
    {
      title: 'Whiteboard Photo',
      summary: 'Extracted 2 boxes and 1 arrow',
      nodes: [
        { id: 'p1', label: 'Web App', kind: 'rectangle', xPct: 10, yPct: 20 },
        { id: 'p2', label: 'Auth', kind: 'c4', iconKey: 'auth', xPct: 55, yPct: 20 },
      ],
      edges: [{ from: 'p1', to: 'p2', label: 'JWT' }],
    },
    { x: 100, y: 100 },
    'light',
    1
  );
  assert.equal(photoEls.length, 3);

  const fixed = applyAuditSuggestedFix(
    {
      id: 'f1',
      nodeId: 'db_1',
      severity: 'critical',
      title: 'Single Point of Failure',
      detail: 'Add read replica / cache',
      fixLabel: 'Add Read Replica',
      addNodeLabel: 'Orders DB Replica',
      addIconKey: 'postgres',
    },
    [existingGw, existingDb],
    'light'
  );
  assert.equal(fixed.createdIds.length, 2);
  assert.ok(fixed.elements.some((e) => (e.text || '').includes('Orders DB Replica')));

  const stickyA = createExcalidrawElement({ id: 's1', type: 'sticky', x: 50, y: 50, width: 160, height: 140, text: 'Slow checkout' });
  const stickyB = createExcalidrawElement({ id: 's2', type: 'sticky', x: 90, y: 80, width: 160, height: 140, text: 'Retry queue needed' });
  const synth = applyWorkshopSynthesis(
    {
      summary: 'Clustered into Reliability',
      clusters: [{ title: 'Reliability', color: '#FEF08A', stickyIds: ['s1', 's2'] }],
      checklistTitle: 'Action Plan',
      checklistItems: [{ text: 'Add idempotency key', priority: 'P0' }],
    },
    [stickyA, stickyB],
    'light'
  );
  assert.ok(synth.elements.some((e) => e.shapeVariant === 'checklist-card'));
  assert.ok(synth.elements.some((e) => e.text === 'Reliability'));
});
