import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  extractSceneBlobs,
  hydrateSceneBlobs,
  validateAndQuarantineScenes,
  pruneCheckpoints,
} from './offlineVault';
import {
  serializeElementsToMermaid,
  exportBoardToMarkdownRFC,
} from './mermaidSync';
import {
  parseExcalidrawLibJSON,
  serializeToExcalidrawLibJSON,
  buildCuratedTechnicalPacks,
} from './excalidrawLib';
import {
  createSpringViewportState,
  setSpringViewportTarget,
  setSpringZoomAroundPoint,
  snapSpringViewportImmediate,
  stepSpringViewport,
} from './springViewport';
import { computeSceneDiff } from './sceneDiff';
import {
  looksLikeSQLDDL,
  extractSQLTables,
  parseSQLDDLToElements,
  looksLikeStructuredJSON,
  parseJSONToDiagramElements,
} from './structuredParsers';
import { createExcalidrawElement } from './excalidrawEngine';
import { SceneDocument, HistoryCheckpoint } from '../types/excalidraw';

function makeSampleScene(): SceneDocument {
  const frame = createExcalidrawElement({
    id: 'frame_edge',
    type: 'frame',
    x: 0,
    y: 0,
    width: 520,
    height: 260,
    frameName: 'Edge Layer',
  });
  const gateway = createExcalidrawElement({
    id: 'node_gw',
    type: 'rectangle',
    x: 40,
    y: 80,
    width: 180,
    height: 80,
    text: 'API Gateway',
  });
  const auth = createExcalidrawElement({
    id: 'node_auth',
    type: 'rectangle',
    x: 300,
    y: 80,
    width: 180,
    height: 80,
    text: 'Auth Service',
  });
  const arrow = createExcalidrawElement({
    id: 'arr_1',
    type: 'arrow',
    x: 220,
    y: 120,
    width: 80,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 80, y: 0 },
    ],
    text: 'JWT Verify',
    strokeStyle: 'dashed',
    startBinding: { elementId: 'node_gw', focus: 0, gap: 4 },
    endBinding: { elementId: 'node_auth', focus: 0, gap: 4 },
  });
  const imgData = 'data:image/png;base64,' + 'A'.repeat(600);
  const img1 = createExcalidrawElement({
    id: 'img_1',
    type: 'image',
    x: 40,
    y: 280,
    width: 120,
    height: 90,
    imageDataUrl: imgData,
  });
  const img2 = createExcalidrawElement({
    id: 'img_2',
    type: 'image',
    x: 200,
    y: 280,
    width: 120,
    height: 90,
    imageDataUrl: imgData,
  });

  return {
    id: 'scene_test_1',
    title: 'Payments Architecture',
    folderId: 'folder_arch',
    tags: ['architecture'],
    updatedAt: 'Just now',
    isFavorite: false,
    author: 'Local Creator',
    collaboratorsCount: 1,
    elements: [frame, gateway, auth, arrow, img1, img2],
    appState: {
      viewBackgroundColor: '#fbfbf9',
      gridSize: 24,
      gridStyle: 'dots',
      theme: 'light',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 1,
      hachureGap: 5,
    },
    comments: [],
  };
}

describe('Phase 1 — Offline Vault Blob Deduplication, Validation & Checkpoints', () => {
  it('deduplicates identical image data URLs and hydrates them back losslessly', () => {
    const scene = makeSampleScene();
    const { dehydratedScene, blobs } = extractSceneBlobs(scene);

    const blobKeys = Object.keys(blobs);
    assert.equal(blobKeys.length, 1, 'Identical images should collapse into a single deduplicated blob hash');

    const img1 = dehydratedScene.elements.find((e) => e.id === 'img_1');
    const img2 = dehydratedScene.elements.find((e) => e.id === 'img_2');
    assert.ok(img1?.imageDataUrl && !img1.imageDataUrl.startsWith('data:image/png'));
    assert.equal(img1?.imageDataUrl, img2?.imageDataUrl);

    const hydrated = hydrateSceneBlobs(dehydratedScene, blobs);
    const hImg1 = hydrated.elements.find((e) => e.id === 'img_1');
    assert.equal(hImg1?.imageDataUrl, scene.elements.find((e) => e.id === 'img_1')?.imageDataUrl);
  });

  it('quarantines malformed scenes while preserving valid scenes', () => {
    const valid = makeSampleScene();
    const { validScenes, quarantinedCount } = validateAndQuarantineScenes([
      valid,
      null,
      { id: '', elements: 'not-an-array' },
      { id: 'broken_no_elements' },
    ]);
    assert.equal(validScenes.length, 1);
    assert.equal(validScenes[0].id, valid.id);
    assert.equal(quarantinedCount, 3);
  });

  it('prunes auto checkpoints to cap while keeping all pinned milestones', () => {
    const checkpoints: HistoryCheckpoint[] = [];
    for (let i = 0; i < 40; i++) {
      checkpoints.push({
        id: `chk_${i}`,
        label: i % 10 === 0 ? `Milestone ${i}` : `Edit ${i}`,
        timestamp: '10:00',
        elementCount: 0,
        elements: [],
        pinned: i % 10 === 0,
        createdAtMs: 1000 + i,
      });
    }
    const pruned = pruneCheckpoints(checkpoints, 20);
    const pinnedCount = pruned.filter((c) => c.pinned).length;
    const autoCount = pruned.filter((c) => !c.pinned).length;
    assert.equal(pinnedCount, 4, 'All 4 pinned milestones must survive pruning');
    assert.equal(autoCount, 20, 'Auto checkpoints should cap at 20');
  });
});

describe('Phase 2 — Bidirectional Mermaid Sync & Markdown RFC Export', () => {
  it('serializes shapes, frames as subgraphs, and dashed labeled arrows to Mermaid', () => {
    const scene = makeSampleScene();
    const mermaid = serializeElementsToMermaid(scene.elements, 'LR');
    assert.match(mermaid, /^flowchart LR/);
    assert.match(mermaid, /subgraph .*Edge Layer/);
    assert.match(mermaid, /API Gateway/);
    assert.match(mermaid, /Auth Service/);
    assert.match(mermaid, /-\.->\|"JWT Verify"\|/);
  });

  it('generates a complete Markdown RFC including Project Context and Mermaid block', () => {
    const scene = makeSampleScene();
    const md = exportBoardToMarkdownRFC(scene, 'All services require mTLS and Postgres 16.');
    assert.match(md, /# Payments Architecture/);
    assert.match(md, /All services require mTLS and Postgres 16/);
    assert.match(md, /```mermaid/);
    assert.match(md, /API Gateway/);
  });
});

describe('Phase 2 — Portable .excalidrawlib Import / Export & Curated Packs', () => {
  it('round-trips curated technical packs through .excalidrawlib v2 JSON', () => {
    const packs = buildCuratedTechnicalPacks();
    assert.ok(packs.length >= 2, 'Should ship curated technical component packs');

    const json = serializeToExcalidrawLibJSON(packs);
    const parsed = parseExcalidrawLibJSON(json);
    assert.equal(parsed.length, packs.length);
    assert.equal(parsed[0].name, packs[0].name);
    assert.ok(parsed[0].elements.length > 0);
  });

  it('supports legacy .excalidrawlib v1 format', () => {
    const sampleEl = createExcalidrawElement({
      type: 'rectangle',
      x: 0,
      y: 0,
      text: 'Legacy Box',
    });
    const v1Json = JSON.stringify({
      type: 'excalidrawlib',
      version: 1,
      library: [[sampleEl]],
    });
    const parsed = parseExcalidrawLibJSON(v1Json);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].elements[0].text, 'Legacy Box');
  });
});

describe('Phase 2 — Critically Damped Spring-Physics Viewport Navigation', () => {
  it('converges smoothly to target without oscillation or NaN even under large dt', () => {
    let state = createSpringViewportState({ zoom: 1, scrollX: 0, scrollY: 0 });
    state = setSpringViewportTarget(state, { zoom: 2, scrollX: -320, scrollY: 180 });
    assert.equal(state.active, true);

    // Simulate frame spike (0.5s) then 60fps steps
    state = stepSpringViewport(state, 0.5);
    assert.ok(Number.isFinite(state.current.zoom));
    assert.ok(Number.isFinite(state.current.scrollX));

    for (let i = 0; i < 120 && state.active; i++) {
      state = stepSpringViewport(state, 1 / 60);
    }
    assert.equal(state.active, false, 'Spring should settle within 2 seconds');
    assert.equal(state.current.zoom, 2);
    assert.equal(state.current.scrollX, -320);
    assert.equal(state.current.scrollY, 180);
  });

  it('preserves world anchor during setSpringZoomAroundPoint and snaps cleanly on cancel', () => {
    let state = createSpringViewportState({ zoom: 1, scrollX: 100, scrollY: 50 });
    state = setSpringZoomAroundPoint(state, 2, 500, 300);
    // Anchor at screen (500, 300): worldX = (500 - 100)/1 = 400 -> new scrollX = 500 - 400*2 = -300
    assert.equal(state.target.zoom, 2);
    assert.equal(state.target.scrollX, -300);
    assert.equal(state.target.scrollY, -200);

    const snapped = snapSpringViewportImmediate({ zoom: 1.5, scrollX: 12, scrollY: 34 });
    assert.equal(snapped.active, false);
    assert.equal(snapped.velocity.zoom, 0);
    assert.equal(snapped.current.zoom, 1.5);
  });
});

describe('Phase 3 — Visual Diff Engine Between Checkpoints', () => {
  it('accurately detects added, removed, moved, text-changed, and unchanged elements', () => {
    const base1 = createExcalidrawElement({ id: 'a', type: 'rectangle', x: 0, y: 0, text: 'Keep' });
    const base2 = createExcalidrawElement({ id: 'b', type: 'rectangle', x: 100, y: 0, text: 'Move & Rename' });
    const base3 = createExcalidrawElement({ id: 'c', type: 'rectangle', x: 200, y: 0, text: 'Remove Me' });

    const curr1 = { ...base1 };
    const curr2 = { ...base2, x: 180, text: 'Renamed' };
    const curr4 = createExcalidrawElement({ id: 'd', type: 'ellipse', x: 300, y: 0, text: 'Added Node' });

    const diff = computeSceneDiff([base1, base2, base3], [curr1, curr2, curr4]);
    assert.equal(diff.unchangedCount, 1);
    assert.equal(diff.added.length, 1);
    assert.equal(diff.added[0].id, 'd');
    assert.equal(diff.removed.length, 1);
    assert.equal(diff.removed[0].id, 'c');
    assert.equal(diff.modified.length, 1);
    assert.equal(diff.modified[0].current.id, 'b');
    assert.ok(diff.modified[0].changes.includes('moved'));
    assert.ok(diff.modified[0].changes.includes('text'));
  });
});

describe('Phase 3 — Offline SQL DDL & JSON Schema Deterministic Parsers', () => {
  it('parses SQL CREATE TABLE DDL into native Velum table elements and FK relation arrows', () => {
    const ddl = `
      CREATE TABLE users (
        id UUID PRIMARY KEY,
        email VARCHAR(255) NOT NULL
      );
      CREATE TABLE orders (
        id UUID PRIMARY KEY,
        user_id UUID REFERENCES users(id),
        total_cents INT NOT NULL
      );
    `;
    assert.equal(looksLikeSQLDDL(ddl), true);
    const tables = extractSQLTables(ddl);
    assert.equal(tables.length, 2);
    assert.equal(tables[1].foreignKeys.length, 1);
    assert.equal(tables[1].foreignKeys[0].toTable, 'users');

    const elements = parseSQLDDLToElements(ddl, { x: 0, y: 0 }, 'light');
    const tableEls = elements.filter((e) => e.type === 'table');
    const arrowEls = elements.filter((e) => e.type === 'arrow');
    assert.equal(tableEls.length, 2);
    assert.equal(arrowEls.length, 1);
    assert.equal(arrowEls[0].startBinding?.elementId, tableEls[1].id);
    assert.equal(arrowEls[0].endBinding?.elementId, tableEls[0].id);
  });

  it('parses structured JSON into connected diagram nodes', () => {
    const json = JSON.stringify({
      service: 'billing-api',
      database: { engine: 'postgres', version: 16 },
      cache: { engine: 'redis', cluster: true },
    });
    assert.equal(looksLikeStructuredJSON(json), true);
    const elements = parseJSONToDiagramElements(json, { x: 0, y: 0 }, 'light');
    const nodes = elements.filter((e) => e.type === 'rectangle');
    const arrows = elements.filter((e) => e.type === 'arrow');
    assert.ok(nodes.length >= 3, 'Should emit root + nested object nodes');
    assert.ok(arrows.length >= 2, 'Should connect root to nested child nodes');
  });
});
