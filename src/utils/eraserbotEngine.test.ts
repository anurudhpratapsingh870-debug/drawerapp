import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMarkdownWithDiagrams,
  injectDiagramIntoMarkdown,
  exportToEraserdiagramFile,
  validateEraserdiagramFormat,
  importFromEraserdiagramFile,
  generateEraserbotPRPayload,
} from './eraserbotEngine';
import { SceneDocument } from '../types/excalidraw';

test('eraserbotEngine - Markdown diagram block parsing', () => {
  const markdown = `# Architecture Overview

Here is our authentication service flow:

<!-- eraser-diagram:diag_auth_flow type="sequence" title="Auth Token Exchange" -->
client > api: POST /auth/login
api > keycloak: Verify Credentials
keycloak > api: 200 OK + JWT
api > client: Set-Cookie HttpOnly
<!-- end-eraser-diagram -->

Next section is database tier:

<!-- eraser-diagram:diag_db_tier type="erd" title="User Database Schema" -->
users [id, email, password_hash]
sessions [id, user_id, expires_at]
users.id > sessions.user_id
<!-- end-eraser-diagram -->

End of doc.`;

  const blocks = parseMarkdownWithDiagrams(markdown);
  assert.equal(blocks.length, 2);

  assert.equal(blocks[0].diagramId, 'diag_auth_flow');
  assert.equal(blocks[0].type, 'sequence');
  assert.equal(blocks[0].title, 'Auth Token Exchange');
  assert.ok(blocks[0].code.includes('client > api: POST /auth/login'));
  assert.ok(blocks[0].lineStart > 1);
  assert.ok(blocks[0].lineEnd >= blocks[0].lineStart);

  assert.equal(blocks[1].diagramId, 'diag_db_tier');
  assert.equal(blocks[1].type, 'erd');
  assert.equal(blocks[1].title, 'User Database Schema');
  assert.ok(blocks[1].code.includes('users.id > sessions.user_id'));
});

test('eraserbotEngine - Inject and update diagram in markdown', () => {
  const initialMd = `# Title\n\nSome intro text.\n`;
  const updatedMd = injectDiagramIntoMarkdown(initialMd, 'diag_vpc', 'group VPC {\n  ECS > RDS\n}', {
    type: 'cloud',
    title: 'VPC Topology',
  });

  assert.ok(updatedMd.includes('<!-- eraser-diagram:diag_vpc type="cloud" title="VPC Topology" -->'));
  assert.ok(updatedMd.includes('group VPC {'));

  // Updating existing block replaces it cleanly
  const secondUpdate = injectDiagramIntoMarkdown(
    updatedMd,
    'diag_vpc',
    'group VPC {\n  ECS > ElastiCache\n  ECS > RDS\n}',
    { type: 'cloud', title: 'VPC Topology v2' }
  );

  const parsed = parseMarkdownWithDiagrams(secondUpdate);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'VPC Topology v2');
  assert.ok(parsed[0].code.includes('ECS > ElastiCache'));
});

test('eraserbotEngine - .eraserdiagram export, validation, and import', () => {
  const mockScene: SceneDocument = {
    id: 'scene_infra_99',
    title: 'Production Infrastructure',
    folderId: 'folder_root',
    tags: ['infra'],
    isFavorite: false,
    author: 'Alex',
    collaboratorsCount: 1,
    comments: [],
    elements: [
      {
        id: 'el_alb',
        type: 'rectangle',
        x: 100,
        y: 100,
        width: 140,
        height: 60,
        c4Title: 'Application Load Balancer',
        angle: 0,
        strokeColor: '#000',
        backgroundColor: '#fff',
        fillStyle: 'solid',
        strokeWidth: 1,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        roundness: false,
        seed: 1,
        version: 1,
        isDeleted: false,
      },
      {
        id: 'arr_1',
        type: 'arrow',
        x: 240,
        y: 130,
        width: 80,
        height: 0,
        startBinding: { elementId: 'el_alb', focus: 0, gap: 1 },
        endBinding: { elementId: 'el_ecs', focus: 0, gap: 1 },
        angle: 0,
        strokeColor: '#000',
        backgroundColor: '#fff',
        fillStyle: 'solid',
        strokeWidth: 1,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        roundness: false,
        seed: 2,
        version: 1,
        isDeleted: false,
      },
    ],
    appState: {
      viewBackgroundColor: '#ffffff',
      theme: 'dark',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 1,
      hachureGap: 4,
    },
    updatedAt: '2026-12-16T00:00:00.000Z',
  };

  const exportedJson = exportToEraserdiagramFile(mockScene, { branch: 'release/v2.4' });
  const validation = validateEraserdiagramFormat(exportedJson);
  assert.equal(validation.valid, true);
  assert.equal(validation.errors.length, 0);
  assert.equal(validation.parsed?.diagramId, 'scene_infra_99');
  assert.equal(validation.parsed?.title, 'Production Infrastructure');
  assert.equal(validation.parsed?.metadata.branch, 'release/v2.4');

  const reimported = importFromEraserdiagramFile(exportedJson);
  assert.equal(reimported.id, 'scene_infra_99');
  assert.equal(reimported.title, 'Production Infrastructure');
  assert.equal(reimported.elements.length, 2);
  assert.equal(reimported.appState.theme, 'dark');
});

test('eraserbotEngine - Generate PR sync payload', () => {
  const mockScene: SceneDocument = {
    id: 'scene_api_mesh',
    title: 'Service Mesh Routing',
    folderId: 'folder_root',
    tags: ['mesh'],
    isFavorite: false,
    author: 'Alex',
    collaboratorsCount: 1,
    comments: [],
    elements: [
      {
        id: 'el_envoy',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        angle: 0,
        strokeColor: '#000',
        backgroundColor: '#fff',
        fillStyle: 'solid',
        strokeWidth: 1,
        strokeStyle: 'solid',
        roughness: 0,
        opacity: 100,
        roundness: false,
        seed: 1,
        version: 1,
        isDeleted: false,
      },
    ],
    appState: {
      viewBackgroundColor: '#ffffff',
      theme: 'light',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 1,
      hachureGap: 4,
    },
    updatedAt: 'Just now',
  };

  const payload = generateEraserbotPRPayload(mockScene, 'feature/mesh-sync');
  assert.equal(payload.branch, 'feature/mesh-sync');
  assert.ok(payload.author.includes('calque-eraserbot'));
  assert.equal(payload.filesChanged.length, 2);
  assert.equal(payload.filesChanged[0].path, 'service-mesh-routing.eraserdiagram');
  assert.equal(payload.diagramStats.syncedCount, 1);
});
