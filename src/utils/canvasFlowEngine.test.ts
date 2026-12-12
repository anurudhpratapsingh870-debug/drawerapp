import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  computeDirectionalSpawn,
  computeLiveAutoGrowHeight,
  computeCornerRadiusFromPoint,
  computeUniformSpacingLayout,
  applyUniformSpacing,
  computeOffCanvasCompass,
  untangleConnectedGraph,
  harmonizeBoardElements,
  swapTwoElements,
  findDragSwapCandidate,
  buildDragSwapPreview,
  commitDragSwap,
  classifyClipboardText,
  buildElementsFromSmartPaste,
  encodeBoardToUrlHash,
  decodeBoardFromUrlHash,
} from './canvasFlowEngine';
import { adaptColorForTheme } from './excalidrawGeometry';

describe('canvasFlowEngine — 8 usability pillars', () => {
  it('Pillar 1: computeDirectionalSpawn spawns connected node & avoids existing collisions', () => {
    const src = createExcalidrawElement({
      type: 'rectangle',
      x: 100,
      y: 100,
      width: 160,
      height: 70,
      strokeColor: '#254edb',
      backgroundColor: '#ebf0ff',
    });
    const blocker = createExcalidrawElement({
      type: 'rectangle',
      x: 344,
      y: 100,
      width: 160,
      height: 70,
    });

    const { node, arrow } = computeDirectionalSpawn(src, 'right', [src, blocker]);
    assert.equal(arrow.type, 'arrow');
    assert.equal(arrow.startBinding?.elementId, src.id);
    assert.equal(arrow.endBinding?.elementId, node.id);
    assert.equal(node.strokeColor, '#254edb');
    assert.notEqual(node.y, blocker.y, 'Should nudge away from colliding blocker');
  });

  it('Pillar 1: computeLiveAutoGrowHeight expands height for long multiline text without shrinking', () => {
    const box = createExcalidrawElement({
      type: 'rectangle',
      x: 0,
      y: 0,
      width: 160,
      height: 60,
      fontSize: 16,
    });
    const shortH = computeLiveAutoGrowHeight(box, 'Hi');
    const longH = computeLiveAutoGrowHeight(
      box,
      'Line 1\nLine 2\nLine 3\nLine 4\nLine 5\nLine 6'
    );
    assert.equal(shortH, 60);
    assert.ok(longH > 120, `Expected expanded height > 120, got ${longH}`);
  });

  it('Pillar 2: computeCornerRadiusFromPoint and uniform spacing bars compute & apply gaps cleanly', () => {
    const box = createExcalidrawElement({ type: 'rectangle', x: 100, y: 100, width: 120, height: 80 });
    const r = computeCornerRadiusFromPoint(box, { x: 124, y: 124 });
    assert.ok(r >= 16 && r <= 40);

    const a = createExcalidrawElement({ type: 'rectangle', x: 0, y: 50, width: 100, height: 60 });
    const b = createExcalidrawElement({ type: 'rectangle', x: 130, y: 50, width: 100, height: 60 });
    const c = createExcalidrawElement({ type: 'rectangle', x: 310, y: 50, width: 100, height: 60 });

    const layout = computeUniformSpacingLayout([a, b, c]);
    assert.ok(layout);
    assert.equal(layout.axis, 'horizontal');
    assert.equal(layout.bars.length, 2);

    const spaced = applyUniformSpacing([a, b, c], layout.orderedIds, 'horizontal', 40);
    const nb = spaced.find((e) => e.id === b.id)!;
    const nc = spaced.find((e) => e.id === c.id)!;
    assert.equal(nb.x, 140);
    assert.equal(nc.x, 280);
  });

  it('Pillar 3: computeOffCanvasCompass returns null when on screen and points back when panned away', () => {
    const el = createExcalidrawElement({ type: 'rectangle', x: 100, y: 100, width: 140, height: 80 });
    const onScreen = computeOffCanvasCompass([el], 0, 0, 1, 1280, 800);
    assert.equal(onScreen, null);

    const pannedFarRight = computeOffCanvasCompass([el], -2500, 0, 1, 1280, 800);
    assert.ok(pannedFarRight);
    assert.equal(pannedFarRight.edge, 'left');
    assert.equal(pannedFarRight.elementCount, 1);
  });

  it('Pillar 4: untangleConnectedGraph supports customizable density & connectorStyle, harmonize & swap work', () => {
    const a = createExcalidrawElement({ type: 'rectangle', x: 600, y: 400, width: 140, height: 60 });
    const b = createExcalidrawElement({ type: 'rectangle', x: 50, y: 10, width: 140, height: 60 });
    const arrow = createExcalidrawElement({
      type: 'arrow',
      x: 600,
      y: 430,
      width: -410,
      height: -390,
      arrowRouting: 'straight',
      startBinding: { elementId: a.id, focus: 0, gap: 6 },
      endBinding: { elementId: b.id, focus: 0, gap: 6 },
    });

    const compact = untangleConnectedGraph([a, b, arrow], null, {
      direction: 'LR',
      density: 'compact',
      connectorStyle: 'keep',
    });
    const airy = untangleConnectedGraph([a, b, arrow], null, {
      direction: 'LR',
      density: 'airy',
      connectorStyle: 'curved',
    });
    const ca = compact.find((e) => e.id === a.id)!;
    const cb = compact.find((e) => e.id === b.id)!;
    const aa = airy.find((e) => e.id === a.id)!;
    const ab = airy.find((e) => e.id === b.id)!;
    assert.ok(ca.x < cb.x, 'Topological source should be placed left of target in LR layout');
    assert.ok(ab.x - aa.x > cb.x - ca.x, 'Airy density should space layers further apart than compact');
    assert.equal(airy.find((e) => e.id === arrow.id)?.arrowRouting, 'curved');

    const harmonized = harmonizeBoardElements(airy, 'botanical', 'light');
    assert.equal(harmonized.find((e) => e.id === a.id)?.strokeColor, '#0b6e4f');

    const swapped = swapTwoElements([a, b], a.id, b.id);
    assert.equal(swapped.find((e) => e.id === a.id)?.x, b.x);
    assert.equal(swapped.find((e) => e.id === b.id)?.x, a.x);
  });

  it('Pillar 4: Real-Time Drag-to-Swap detects overlap, previews glide, and commits swap with bound arrows', () => {
    const cardA = createExcalidrawElement({ type: 'rectangle', x: 100, y: 100, width: 160, height: 80 });
    const cardB = createExcalidrawElement({ type: 'rectangle', x: 340, y: 100, width: 160, height: 80 });
    const link = createExcalidrawElement({
      type: 'arrow',
      x: 260,
      y: 140,
      width: 80,
      height: 0,
      points: [
        { x: 0, y: 0 },
        { x: 80, y: 0 },
      ],
      startBinding: { elementId: cardA.id, focus: 0, gap: 6, port: 'right' },
      endBinding: { elementId: cardB.id, focus: 0, gap: 6, port: 'left' },
    });

    // Simulate dragging cardA directly over cardB
    const draggedA = { ...cardA, x: 350, y: 108 };
    const candidate = findDragSwapCandidate(draggedA, [draggedA, cardB, link]);
    assert.equal(candidate?.id, cardB.id);

    // Live preview moves cardB into cardA's vacated original slot (100, 100)
    const preview = buildDragSwapPreview([draggedA, cardB, link], cardA.id, cardB.id, { x: 100, y: 100 });
    const previewB = preview.find((e) => e.id === cardB.id)!;
    assert.equal(previewB.x, 100);
    assert.equal(previewB.y, 100);

    // Commit snaps draggedA into cardB's slot and cardB into cardA's original slot, keeping link bound
    const committed = commitDragSwap([draggedA, cardB, link], cardA.id, cardB.id, { x: 100, y: 100 });
    const finalA = committed.find((e) => e.id === cardA.id)!;
    const finalB = committed.find((e) => e.id === cardB.id)!;
    const finalLink = committed.find((e) => e.id === link.id)!;
    assert.equal(finalA.x, 340);
    assert.equal(finalB.x, 100);
    assert.equal(finalLink.startBinding?.elementId, cardA.id);
    assert.equal(finalLink.endBinding?.elementId, cardB.id);
  });

  it('Theme engine: adaptColorForTheme adapts Harmonize & ink hexes cleanly in BOTH Light and Dark modes', () => {
    // Light -> Dark
    assert.equal(adaptColorForTheme('#ebf0ff', 'dark', 'fill'), '#172240');
    assert.equal(adaptColorForTheme('#0b0f19', 'dark', 'stroke'), '#f4f6fb');
    // Already-dark Harmonize fills and bright Dark-mode ink must NOT double-invert in Dark mode
    assert.equal(adaptColorForTheme('#331d14', 'dark', 'fill'), '#331d14');
    assert.equal(adaptColorForTheme('#17233b', 'dark', 'fill'), '#17233b');
    assert.equal(adaptColorForTheme('#fafaf9', 'dark', 'stroke'), '#fafaf9');
    assert.equal(adaptColorForTheme('#ffffff', 'dark', 'stroke'), '#ffffff');
    // Dark -> Light (cards harmonized in dark mode must stay readable when switched to light mode)
    assert.equal(adaptColorForTheme('#172240', 'light', 'fill'), '#ebf0ff');
    assert.equal(adaptColorForTheme('#f4f6fb', 'light', 'stroke'), '#0b0f19');
    assert.equal(adaptColorForTheme('#6e91ff', 'light', 'stroke'), '#254edb');
  });

  it('Pillar 5: classifyClipboardText & buildElementsFromSmartPaste handle URL, CSV table, and outlines', () => {
    assert.equal(classifyClipboardText('https://velum.design/docs/architecture').kind, 'url');
    assert.equal(classifyClipboardText('Service,Latency,Owner\nAPI,12ms,Core\nDB,4ms,Infra').kind, 'table');
    assert.equal(classifyClipboardText('- Capture idea\n- Map architecture\n- Ship clean board').kind, 'outline');

    const flowEls = buildElementsFromSmartPaste(
      '- Capture\n- Map\n- Ship',
      'flowchart',
      { x: 400, y: 300 },
      'light'
    );
    assert.equal(flowEls.filter((e) => e.type === 'rectangle').length, 3);
    assert.equal(flowEls.filter((e) => e.type === 'arrow').length, 2);

    const tblEls = buildElementsFromSmartPaste(
      'Col A,Col B\n1,2',
      'table',
      { x: 400, y: 300 },
      'light'
    );
    assert.equal(tblEls[0].type, 'table');
    assert.equal(tblEls[0].tableData?.rows.length, 2);
  });

  it('Pillar 8: encodeBoardToUrlHash & decodeBoardFromUrlHash round-trip cleanly offline', async () => {
    const el = createExcalidrawElement({
      type: 'rectangle',
      x: 42,
      y: 84,
      width: 180,
      height: 70,
      text: 'Zero-Backend Shared Node',
    });
    const hash = await encodeBoardToUrlHash({
      title: 'Offline Shared Architecture',
      elements: [el],
      appState: {
        viewBackgroundColor: '#f8f9fc',
        zoom: 1,
        scrollX: 0,
        scrollY: 0,
        gridSize: 24,
        theme: 'light',
        zenModeEnabled: false,
        viewModeEnabled: false,
        roughBowing: 1,
        hachureGap: 6,
      },
    });
    assert.ok(hash.startsWith('#velum-board='));
    const decoded = await decodeBoardFromUrlHash(hash);
    assert.ok(decoded);
    assert.equal(decoded.title, 'Offline Shared Architecture');
    assert.equal(decoded.elements.length, 1);
    assert.equal(decoded.elements[0].text, 'Zero-Backend Shared Node');
  });
});
