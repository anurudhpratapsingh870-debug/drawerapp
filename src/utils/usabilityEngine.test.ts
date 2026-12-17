import test from 'node:test';
import assert from 'node:assert/strict';
import {
  looksLikeFlowSyntax,
  parseTypeToFlowSyntax,
  filterSlashCommands,
  parseSlashCommand,
  findArrowSplitCandidate,
  spliceElementIntoArrow,
  computeSelectionCategories,
  filterSelectionByCategory,
  evaluateHoldKeyRelease,
  searchScenesDeep,
  sortWorkspaceScenes,
  parseImportedFileToElements,
} from './usabilityEngine';
import { createExcalidrawElement } from './excalidrawEngine';
import { SceneDocument } from '../types/excalidraw';

test('looksLikeFlowSyntax & parseTypeToFlowSyntax generate bound horizontal chains', () => {
  assert.equal(looksLikeFlowSyntax('Auth -> API -> Redis'), true);
  assert.equal(looksLikeFlowSyntax('Just normal text'), false);

  const elements = parseTypeToFlowSyntax('Auth -[JWT]-> API -> {Valid?} -> Redis', { x: 400, y: 200 }, 'light');
  const nodes = elements.filter((e) => e.type !== 'arrow');
  const arrows = elements.filter((e) => e.type === 'arrow');

  assert.equal(nodes.length, 4);
  assert.equal(arrows.length, 3);
  assert.equal(nodes[2].type, 'diamond');
  assert.equal(nodes[2].text, 'Valid?');
  assert.equal(arrows[0].text, 'JWT');
  assert.equal(arrows[0].startBinding?.elementId, nodes[0].id);
  assert.equal(arrows[0].endBinding?.elementId, nodes[1].id);
});

test('filterSlashCommands & parseSlashCommand handle table dimensions and quick inserts', () => {
  const allCmds = filterSlashCommands('/');
  assert.ok(allCmds.length >= 6);

  const tabMatches = filterSlashCommands('/tab');
  assert.equal(tabMatches[0]?.id, 'table');

  const tableParsed = parseSlashCommand('/table 4x3', { x: 300, y: 250 });
  assert.ok(tableParsed);
  assert.equal(tableParsed.elements.length, 1);
  assert.equal(tableParsed.elements[0].type, 'table');
  assert.equal(tableParsed.elements[0].tableData?.rows.length, 4);
  assert.equal(tableParsed.elements[0].tableData?.rows[0].length, 3);
});

test('findArrowSplitCandidate and spliceElementIntoArrow split A -> B into A -> Card -> B', () => {
  const boxA = createExcalidrawElement({ id: 'a', type: 'rectangle', x: 100, y: 200, width: 140, height: 70 });
  const boxB = createExcalidrawElement({ id: 'b', type: 'rectangle', x: 600, y: 200, width: 140, height: 70 });
  const arrowAB = createExcalidrawElement({
    id: 'arr1',
    type: 'arrow',
    x: 244,
    y: 235,
    width: 352,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 352, y: 0 },
    ],
    startBinding: { elementId: 'a', focus: 0, gap: 4 },
    endBinding: { elementId: 'b', focus: 0, gap: 4 },
    endArrowhead: 'arrow',
  });
  const card = createExcalidrawElement({ id: 'c', type: 'rectangle', x: 350, y: 198, width: 140, height: 74 });

  const candidate = findArrowSplitCandidate(card, [boxA, boxB, arrowAB, card]);
  assert.ok(candidate);
  assert.equal(candidate.arrowId, 'arr1');

  const spliced = spliceElementIntoArrow([boxA, boxB, arrowAB, card], 'c', 'arr1');
  const arrows = spliced.filter((e) => e.type === 'arrow');
  assert.equal(arrows.length, 2);

  const incoming = arrows.find((a) => a.endBinding?.elementId === 'c');
  const outgoing = arrows.find((a) => a.startBinding?.elementId === 'c');
  assert.ok(incoming);
  assert.ok(outgoing);
  assert.equal(incoming.startBinding?.elementId, 'a');
  assert.equal(outgoing.endBinding?.elementId, 'b');
});

test('computeSelectionCategories and filterSelectionByCategory narrow mixed selections', () => {
  const r1 = createExcalidrawElement({ id: 'r1', type: 'rectangle', x: 0, y: 0, strokeColor: '#6965db' });
  const r2 = createExcalidrawElement({ id: 'r2', type: 'sticky', x: 200, y: 0, strokeColor: '#9c7813' });
  const a1 = createExcalidrawElement({ id: 'a1', type: 'arrow', x: 100, y: 20, strokeColor: '#6965db' });
  const t1 = createExcalidrawElement({ id: 't1', type: 'text', x: 50, y: 90, strokeColor: '#1e1e1e' });

  const sel = [r1, r2, a1, t1];
  const summary = computeSelectionCategories(sel);
  assert.equal(summary.total, 4);
  assert.equal(summary.shapesCount, 2);
  assert.equal(summary.arrowsCount, 1);
  assert.equal(summary.textCount, 1);
  assert.equal(summary.sameStrokeCount, 2);
  assert.equal(summary.hasMixedTypes, true);

  assert.deepEqual(filterSelectionByCategory(sel, 'shapes'), ['r1', 'r2']);
  assert.deepEqual(filterSelectionByCategory(sel, 'arrows'), ['a1']);
  assert.deepEqual(filterSelectionByCategory(sel, 'text'), ['t1']);
  assert.deepEqual(filterSelectionByCategory(sel, 'same-stroke'), ['r1', 'a1']);
});

test('evaluateHoldKeyRelease reverts held tool after >=220ms or pointer usage, keeps quick tap locked', () => {
  const quickTap = evaluateHoldKeyRelease({
    toolBeforeKey: 'selection',
    heldTool: 'eraser',
    currentActiveTool: 'eraser',
    pressedAtMs: 1000,
    releasedAtMs: 1120,
    usedPointerDuringHold: false,
  });
  assert.equal(quickTap.shouldRevert, false);
  assert.equal(quickTap.nextTool, 'eraser');

  const springLoaded = evaluateHoldKeyRelease({
    toolBeforeKey: 'selection',
    heldTool: 'eraser',
    currentActiveTool: 'eraser',
    pressedAtMs: 1000,
    releasedAtMs: 1350,
    usedPointerDuringHold: false,
  });
  assert.equal(springLoaded.shouldRevert, true);
  assert.equal(springLoaded.nextTool, 'selection');

  const usedPointer = evaluateHoldKeyRelease({
    toolBeforeKey: 'rectangle',
    heldTool: 'hand',
    currentActiveTool: 'hand',
    pressedAtMs: 1000,
    releasedAtMs: 1150,
    usedPointerDuringHold: true,
  });
  assert.equal(usedPointer.shouldRevert, true);
  assert.equal(usedPointer.nextTool, 'rectangle');
});

test('searchScenesDeep finds matching nodes inside canvases and sortWorkspaceScenes orders cleanly', () => {
  const makeScene = (id: string, title: string, nodeText: string, elCount = 1): SceneDocument => ({
    id,
    title,
    folderId: 'f1',
    tags: [],
    updatedAt: 'Now',
    isFavorite: false,
    author: 'Tester',
    collaboratorsCount: 1,
    elements: Array.from({ length: elCount }, (_, i) =>
      createExcalidrawElement({
        id: `${id}_el_${i}`,
        type: 'rectangle',
        x: i * 100,
        y: 0,
        text: i === 0 ? nodeText : 'Extra',
      })
    ),
    comments: [],
    appState: {
      viewBackgroundColor: '#ffffff',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: null,
      theme: 'light',
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 1,
      hachureGap: 5,
    },
  });

  const s1 = makeScene('s1', 'API Architecture', 'Webhook Worker Queue', 5);
  const s2 = makeScene('s2', 'Beta Roadmap', 'Onboarding Funnel', 2);
  const s3: SceneDocument = {
    ...makeScene('s3', 'Order Flow Studio', 'Canvas Label', 1),
    studioData: { lanes: [{ name: 'Settlement Ledger Gateway' }] } as any,
  };
  const sTrashed: SceneDocument = {
    ...makeScene('s_trash', 'Deleted Architecture', 'Webhook Secret', 1),
    isTrashed: true,
  };

  const deepHits = searchScenesDeep([s1, s2, s3, sTrashed], 'Webhook');
  assert.equal(deepHits.length, 1);
  assert.equal(deepHits[0].scene.id, 's1');
  assert.equal(deepHits[0].matchSource, 'element');
  assert.equal(deepHits[0].matchedElementId, 's1_el_0');
  assert.ok(deepHits[0].matchSnippet?.includes('Webhook'));

  const studioHits = searchScenesDeep([s1, s2, s3], 'Settlement Ledger');
  assert.equal(studioHits.length, 1);
  assert.equal(studioHits[0].scene.id, 's3');

  const byTitle = sortWorkspaceScenes([s2, s1], 'title');
  assert.equal(byTitle[0].id, 's1');

  const byObjects = sortWorkspaceScenes([s2, s1], 'objects');
  assert.equal(byObjects[0].id, 's1');
});

test('parseImportedFileToElements handles csv tables, mermaid graphs, markdown, and svg', () => {
  const csvResult = parseImportedFileToElements('metrics.csv', 'Stage,Owner,Status\nDraft,Ava,Done\nQA,Liam,Active');
  assert.equal(csvResult.title, 'metrics');
  assert.equal(csvResult.elements[0].type, 'table');
  assert.equal(csvResult.elements[0].tableData?.rows.length, 3);

  const mdFlow = parseImportedFileToElements('pipeline.md', 'Browser -> Edge -> Origin');
  assert.ok(mdFlow.elements.some((e) => e.type === 'arrow'));

  const svgRes = parseImportedFileToElements('badge.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"></svg>');
  assert.equal(svgRes.elements[0].type, 'image');
  assert.ok(svgRes.elements[0].imageDataUrl?.startsWith('data:image/svg+xml'));
});
