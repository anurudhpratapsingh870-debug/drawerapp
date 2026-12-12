import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHITECT_C4_CATALOG,
  ARCHITECT_CLOUD_INFRA_CATALOG,
  ARCHITECT_PROTOCOL_PILLS,
  MODE_AESTHETIC_PRESETS,
  adaptElementsToDarkTheme,
  createArchitectStencilElement,
  createArchitectureLegendElement,
} from './workspaceModeEngine';
import { computeOrthogonalRouteWithClearance, computeConnectorGeometry } from './canvasProEngine';
import { adaptColorForTheme } from './excalidrawGeometry';
import {
  escapeMermaidLabel,
  serializeElementsToMermaid,
  syncMermaidPreservingPositions,
} from './mermaidSync';
import { createExcalidrawElement, parseMermaidToExcalidraw } from './excalidrawEngine';
import {
  parseErdElementToModel,
  serializeErdModelToPatch,
} from '../components/editor/ErdTableEditorModal';
import {
  CANVAS_TEMPLATES,
  filterCanvasTemplates,
  instantiateCanvasTemplate,
} from './canvasTemplates';

describe('Architect visual identity & dark-theme adaptation', () => {
  it('defines unified modern engineering light theme and Pro Dark theme', () => {
    const pro = MODE_AESTHETIC_PRESETS.pro;
    assert.equal(pro.light.canvasBg, '#F8FAFC');
    assert.equal(pro.light.gridStyle, 'grid');
    assert.equal(pro.light.accentColor, '#2563EB');

    assert.equal(pro.dark.canvasBg, '#0E1014');
    assert.equal(pro.dark.gridStyle, 'blueprint');
    assert.equal(pro.dark.accentColor, '#3B82F6');
  });

  it('automatically adapts dark strokes and light fills on imported boards for True Pro Dark mode', () => {
    const imported = [
      createExcalidrawElement({
        id: 'imp_1',
        type: 'rectangle',
        x: 40,
        y: 40,
        width: 180,
        height: 80,
        text: 'Legacy Service',
        strokeColor: '#0F172A',
        backgroundColor: '#FFFFFF',
        textColor: '#1E293B',
      }),
    ];
    const adapted = adaptElementsToDarkTheme(imported, true);
    assert.notEqual(adapted[0].strokeColor, '#0F172A');
    assert.notEqual(adapted[0].backgroundColor, '#FFFFFF');
    assert.equal(adapted[0].textColor?.toLowerCase(), '#f0f6fc');
  });

  it('preserves soft #E2E8F0 hairline borders in light mode and adapts them cleanly in dark mode', () => {
    assert.equal(adaptColorForTheme('#E2E8F0', 'light', 'stroke').toLowerCase(), '#e2e8f0');
    assert.equal(adaptColorForTheme('#CBD5E1', 'light', 'stroke').toLowerCase(), '#cbd5e1');
    const darkBorder = adaptColorForTheme('#E2E8F0', 'dark', 'stroke').toLowerCase();
    assert.ok(darkBorder === '#2d3548' || darkBorder === '#29303d' || darkBorder === '#384459');
  });
});

describe('Architect Library stencils & interactive ERD table model', () => {
  it('provides all 5 C4 Model stencils, 10 Cloud & Infra stencils, and 5 Protocol/SLA pills', () => {
    assert.equal(ARCHITECT_C4_CATALOG.length, 5);
    assert.equal(ARCHITECT_CLOUD_INFRA_CATALOG.length, 10);
    assert.equal(ARCHITECT_PROTOCOL_PILLS.length, 5);

    for (const stencil of [...ARCHITECT_C4_CATALOG, ...ARCHITECT_CLOUD_INFRA_CATALOG]) {
      const el = createArchitectStencilElement(stencil.id, { x: 240, y: 180 }, 'light');
      assert.equal(el.roughness, 0);
      assert.ok((el.borderRadius ?? 0) >= 6);
      assert.ok(el.text && el.text.length > 0);
      assert.ok(
        (el.roleLayer && el.roleLayer.length > 0) ||
          el.shapeVariant === 'vpc-boundary' ||
          el.shapeVariant === 'swimlane'
      );
    }
  });

  it('parses and serializes interactive ERD table columns with PK/FK/UQ/NOT NULL badges', () => {
    const erd = createExcalidrawElement({
      id: 'erd_users',
      type: 'rectangle',
      shapeVariant: 'erd-table',
      x: 100,
      y: 100,
      width: 240,
      height: 150,
      text: 'users',
      tableData: {
        headerRow: true,
        rows: [
          ['users', 'Type', 'Key'],
          ['id', 'UUID', 'PK · NOT NULL'],
          ['org_id', 'UUID', 'FK -> orgs.id · NOT NULL'],
          ['email', 'VARCHAR(255)', 'UQ'],
        ],
      },
    });
    const model = parseErdElementToModel(erd);
    assert.equal(model.tableName, 'users');
    assert.equal(model.columns.length, 3);
    assert.ok(model.columns[0].badges.includes('PK'));
    assert.ok(model.columns[1].badges.includes('FK'));
    assert.ok(model.columns[2].badges.includes('UQ'));

    model.columns.push({
      id: 'col_new',
      name: 'workspace_id',
      type: 'UUID',
      badges: ['FK', 'NOT NULL'],
      fkRef: 'workspaces.id',
    });

    const patch = serializeErdModelToPatch(model.tableName, model.columns, erd.width);
    assert.equal(patch.text, 'users');
    assert.equal(patch.tableData?.rows.length, 5);
    assert.equal(patch.tableData?.rows[4][0], 'workspace_id');
    assert.equal(patch.tableData?.rows[4][1], 'UUID');
    assert.ok(patch.tableData?.rows[4][2].includes('FK -> workspaces.id'));
    assert.ok((patch.height || 0) >= 150);
  });

  it('generates a 1-click color-coded Diagram Legend card matching nodes on canvas', () => {
    const nodes = [
      createExcalidrawElement({
        id: 'n1',
        type: 'rectangle',
        shapeVariant: 'c4-container',
        x: 0,
        y: 0,
        width: 180,
        height: 80,
        text: 'API Gateway',
        roleLayer: 'Ingress',
        strokeColor: '#2563EB',
        backgroundColor: '#EFF6FF',
      }),
      createExcalidrawElement({
        id: 'n2',
        type: 'rectangle',
        shapeVariant: 'cylinder',
        x: 300,
        y: 0,
        width: 180,
        height: 80,
        text: 'PostgreSQL 16',
        roleLayer: 'Data Store',
        strokeColor: '#0F766E',
        backgroundColor: '#F0FDFA',
      }),
    ];
    const legend = createArchitectureLegendElement(nodes, { x: 600, y: 200 }, 'light');
    assert.equal(legend.shapeVariant, 'legend-card');
    assert.equal(legend.roughness, 0);
    assert.equal(legend.borderRadius, 6);
    assert.ok(legend.tableData && legend.tableData.rows.length >= 3);
    const labels = legend.tableData.rows.map((r) => r[1]);
    assert.ok(labels.includes('Ingress'));
    assert.ok(labels.includes('Data Store'));
  });
});

describe('Orthogonal connector routing with bounding-box clearance', () => {
  it('routes around an intermediate blocking C4/Cloud node without cutting through its box', () => {
    const startNode = createExcalidrawElement({
      id: 'node_a',
      type: 'rectangle',
      x: 40,
      y: 200,
      width: 160,
      height: 80,
      text: 'Client',
    });
    const blocker = createExcalidrawElement({
      id: 'node_blocker',
      type: 'rectangle',
      x: 300,
      y: 190,
      width: 180,
      height: 100,
      text: 'Blocking Service',
    });
    const endNode = createExcalidrawElement({
      id: 'node_b',
      type: 'rectangle',
      x: 600,
      y: 200,
      width: 160,
      height: 80,
      text: 'Database',
    });
    const arrow = createExcalidrawElement({
      id: 'conn_1',
      type: 'arrow',
      arrowRouting: 'elbow',
      x: 200,
      y: 240,
      width: 400,
      height: 0,
      points: [
        { x: 0, y: 0 },
        { x: 400, y: 0 },
      ],
      startBinding: { elementId: 'node_a', focus: 0, gap: 4, port: 'right' },
      endBinding: { elementId: 'node_b', focus: 0, gap: 4, port: 'left' },
    });

    const route = computeOrthogonalRouteWithClearance(
      { x: 200, y: 240 },
      { x: 600, y: 240 },
      {
        startPort: 'right',
        endPort: 'left',
        startElementId: 'node_a',
        endElementId: 'node_b',
        obstacles: [startNode, blocker, endNode, arrow],
      }
    );
    assert.ok(route.length >= 4, 'Detour route should introduce clearance waypoints');

    // Verify no segment cuts through the interior of the blocker box [300..480, 190..290]
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i];
      const b = route[i + 1];
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      const cutsHorizontally =
        Math.abs(a.y - b.y) < 0.5 && a.y > 190 && a.y < 290 && maxX > 300 && minX < 480;
      const cutsVertically =
        Math.abs(a.x - b.x) < 0.5 && a.x > 300 && a.x < 480 && maxY > 190 && minY < 290;
      assert.equal(cutsHorizontally, false, `Horizontal segment ${i} cut through blocker`);
      assert.equal(cutsVertically, false, `Vertical segment ${i} cut through blocker`);
    }

    const geom = computeConnectorGeometry(arrow, [startNode, blocker, endNode, arrow]);
    assert.ok(geom.elbowPoints && geom.elbowPoints.length >= 4);
  });

  it('routes horizontally aligned unobstructed nodes as a straight line with zero upward loop', () => {
    const eventStream = createExcalidrawElement({
      id: 'event_stream',
      type: 'rectangle',
      x: 420,
      y: 360,
      width: 190,
      height: 82,
      text: 'Event Stream',
    });
    const primaryStore = createExcalidrawElement({
      id: 'primary_store',
      type: 'rectangle',
      x: 680,
      y: 360,
      width: 190,
      height: 82,
      text: 'Primary Store',
    });
    const sqlArrow = createExcalidrawElement({
      id: 'conn_sql',
      type: 'arrow',
      arrowRouting: 'elbow',
      x: 610,
      y: 401,
      width: 70,
      height: 0,
      text: 'SQL',
      points: [
        { x: 0, y: 0 },
        { x: 70, y: 0 },
      ],
      startBinding: { elementId: 'event_stream', focus: 0, gap: 4, port: 'right' },
      endBinding: { elementId: 'primary_store', focus: 0, gap: 4, port: 'left' },
    });

    const route = computeOrthogonalRouteWithClearance(
      { x: 610, y: 401 },
      { x: 680, y: 401 },
      {
        startPort: 'right',
        endPort: 'left',
        startElementId: 'event_stream',
        endElementId: 'primary_store',
        obstacles: [eventStream, primaryStore, sqlArrow],
      }
    );

    assert.equal(route.length, 2, 'Unobstructed aligned nodes should route as a straight 2-point segment');
    assert.equal(route[0].y, 401);
    assert.equal(route[1].y, 401);
  });
});

describe('Mermaid sync polish & escaping', () => {
  it('escapes quotes, pipes, brackets, and special characters cleanly and excludes stickies/tips', () => {
    const escaped = escapeMermaidLabel('API [v2] | "Auth" & <TLS>');
    assert.ok(!escaped.includes('"'));
    assert.ok(!escaped.includes('|'));
    assert.ok(!escaped.includes('['));
    assert.ok(!escaped.includes('<'));

    const svc = createExcalidrawElement({
      id: 'm_svc',
      type: 'rectangle',
      x: 100,
      y: 120,
      width: 180,
      height: 80,
      text: 'Orders API "v2" [gRPC]',
      roleLayer: 'Microservice',
      slaMetric: 'p99 < 20ms',
      docsUrl: 'https://docs.internal/orders',
    });
    const sticky = createExcalidrawElement({
      id: 'm_sticky',
      type: 'sticky',
      x: 400,
      y: 120,
      width: 180,
      height: 150,
      text: 'Remember to check rate limits!',
    });
    const vpc = createExcalidrawElement({
      id: 'm_vpc',
      type: 'rectangle',
      shapeVariant: 'vpc-boundary',
      x: 50,
      y: 70,
      width: 320,
      height: 200,
      text: 'Prod VPC (us-east-1)',
    });

    const mmd = serializeElementsToMermaid([vpc, svc, sticky], {
      excludeStickiesAndTips: true,
    });
    assert.ok(mmd.includes('subgraph '));
    assert.ok(!mmd.includes('Remember to check rate limits'));

    // Position-preserving sync keeps coordinates and architecture spec metadata
    const synced = syncMermaidPreservingPositions(
      'flowchart LR\n  A["Orders API"] --> B["PostgreSQL 16"]',
      [
        {
          ...svc,
          text: 'Orders API',
        },
      ],
      parseMermaidToExcalidraw
    );
    const preserved = synced.find((e) => e.text === 'Orders API');
    assert.ok(preserved);
    assert.equal(preserved.x, 100);
    assert.equal(preserved.y, 120);
    assert.equal(preserved.roleLayer, 'Microservice');
    assert.equal(preserved.docsUrl, 'https://docs.internal/orders');
    assert.equal(preserved.slaMetric, 'p99 < 20ms');
  });
});

describe('Architect-first starter boards (4 high-contrast boards)', () => {
  const expectedIds = [
    'arch-microservices',
    'arch-c4-container',
    'data-er-schema',
    'arch-rag-ai',
  ] as const;

  const expectedTitles: Record<(typeof expectedIds)[number], string> = {
    'arch-microservices': 'Cloud Microservices & Event Mesh',
    'arch-c4-container': 'C4 System & Container Map',
    'data-er-schema': 'SaaS PostgreSQL ERD Schema',
    'arch-rag-ai': 'AI RAG Inference Pipeline',
  };

  it('sorts all 4 Architect starter boards first in the Architect template tab', () => {
    const archTemplates = filterCanvasTemplates(CANVAS_TEMPLATES, 'architect', '');
    assert.deepEqual(
      archTemplates.slice(0, 4).map((t) => t.id),
      [...expectedIds]
    );
  });

  it('instantiates all 4 boards with high-contrast text (zero pale-yellow text) and interactive ERD tables', () => {
    const unreadablePaleYellows = new Set(['#fef08a', '#fde047', '#fef3c7', '#fef9c3', '#fffbeb']);

    for (const id of expectedIds) {
      const inst = instantiateCanvasTemplate(id);
      assert.equal(inst.defaultTitle, expectedTitles[id]);
      assert.ok(inst.elements.length >= 6);

      for (const el of inst.elements) {
        if (el.textColor) {
          assert.equal(
            unreadablePaleYellows.has(el.textColor.toLowerCase()),
            false,
            `Template ${id} element ${el.id} used unreadable pale yellow textColor ${el.textColor}`
          );
        }
      }
    }

    const erdBoard = instantiateCanvasTemplate('data-er-schema');
    const erdTables = erdBoard.elements.filter((el) => el.shapeVariant === 'erd-table');
    assert.equal(erdTables.length, 4, 'SaaS PostgreSQL ERD Schema should contain 4 interactive erd-table nodes');
    for (const tbl of erdTables) {
      assert.ok(tbl.tableData && tbl.tableData.rows.length >= 4);
    }
  });
});
