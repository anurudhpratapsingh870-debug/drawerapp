import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine.ts';
import {
  CURATED_COLOR_GROUPS,
  PRO_STROKE_PALETTE,
  hexToHsl,
  hslToHex,
  normalizeHexInput,
  findNearestMagneticPort,
  createQuickSpawnNodeAndArrow,
  computeConnectorGeometry,
  controlPointFromCurveMidpoint,
  computePointOnConnector,
  getSpecializedShapeSVGPath,
  STENCIL_SHAPE_CATALOG,
  computeCalligraphicOutline,
  sliceFreedrawElementByEraser,
  recognizeHandDrawnShape,
  spawnMindmapBranch,
  parseRichStickyLines,
  toggleStickyChecklistLine,
  createTableElement,
  hitTestTableCell,
  mutateTableData,
  flipElements,
  computeDistanceRedlines,
  findMatchingElements,
  replaceTextInElements,
  computeAutoFitTextHeight,
  stepInertialVelocity,
  interpolateViewport,
} from './canvasProEngine.ts';

describe('canvasProEngine — colors & palettes', () => {
  it('provides 24+ curated strokes and round-trips hex/HSL conversion', () => {
    assert.ok(CURATED_COLOR_GROUPS.length >= 4);
    assert.ok(PRO_STROKE_PALETTE.length >= 24);
    const hsl = hexToHsl('#254edb');
    const back = hslToHex(hsl.h, hsl.s, hsl.l);
    assert.ok(back.startsWith('#') && back.length === 7);
    assert.equal(normalizeHexInput('fff'), '#ffffff');
    assert.equal(normalizeHexInput('#254EDB'), '#254edb');
    assert.equal(normalizeHexInput('invalid'), null);
  });
});

describe('canvasProEngine — connectors, ports & quick-spawn', () => {
  it('snaps to nearest magnetic port and spawns connected node + arrow', () => {
    const box = createExcalidrawElement({
      id: 'box_1',
      type: 'rectangle',
      x: 100,
      y: 100,
      width: 160,
      height: 80,
    });
    const port = findNearestMagneticPort({ x: 266, y: 142 }, [box]);
    assert.ok(port);
    assert.equal(port.side, 'right');

    const { node, arrow } = createQuickSpawnNodeAndArrow(box, 'right');
    assert.ok(node.x > box.x + box.width);
    assert.equal(arrow.startBinding?.elementId, box.id);
    assert.equal(arrow.endBinding?.elementId, node.id);
    assert.equal(arrow.arrowRouting, 'curved');
  });

  it('solves quadratic curve control points and evaluates connector label positions', () => {
    const arrow = createExcalidrawElement({
      id: 'arr_1',
      type: 'arrow',
      x: 0,
      y: 0,
      width: 200,
      height: 0,
      points: [
        { x: 0, y: 0 },
        { x: 200, y: 0 },
      ],
      arrowRouting: 'curved',
    });
    const ctrl = controlPointFromCurveMidpoint(arrow, { x: 100, y: 60 });
    const bent = { ...arrow, controlPoint: ctrl };
    const geom = computeConnectorGeometry(bent);
    assert.equal(Math.round(geom.midOnCurve.x), 100);
    assert.equal(Math.round(geom.midOnCurve.y), 60);

    const p25 = computePointOnConnector(bent, 0.25);
    assert.ok(p25.x > 40 && p25.x < 60);
    assert.ok(p25.y > 0);
  });
});

describe('canvasProEngine — 11 specialized shapes, ink, eraser & recognition', () => {
  it('generates valid SVG paths for all 11 stencil variants', () => {
    assert.equal(STENCIL_SHAPE_CATALOG.length, 11);
    for (const def of STENCIL_SHAPE_CATALOG) {
      const res = getSpecializedShapeSVGPath(def.variant, 10, 20, def.width, def.height);
      assert.ok(res.mainPath.startsWith('M '));
    }
  });

  it('computes calligraphic tapered outline and slices freedraw strokes', () => {
    const pts = Array.from({ length: 12 }, (_, i) => ({ x: i * 12, y: 0 }));
    const outline = computeCalligraphicOutline(pts, 4);
    assert.equal(outline.length, pts.length * 2);

    const stroke = createExcalidrawElement({
      id: 'fd_1',
      type: 'freedraw',
      x: 0,
      y: 0,
      width: 132,
      height: 4,
      points: pts,
    });
    const sliced = sliceFreedrawElementByEraser(stroke, { x: 60, y: 0 }, 16);
    assert.equal(sliced.changed, true);
    assert.equal(sliced.replacements.length, 2);
  });

  it('recognizes a rough hand-drawn circle as an ellipse', () => {
    const circlePts = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 27) * Math.PI * 2;
      return { x: 60 + Math.cos(a) * 50, y: 60 + Math.sin(a) * 50 };
    });
    const fd = createExcalidrawElement({
      type: 'freedraw',
      x: 100,
      y: 100,
      width: 100,
      height: 100,
      points: circlePts,
    });
    const recognized = recognizeHandDrawnShape(fd);
    assert.ok(recognized);
    assert.equal(recognized.kind, 'ellipse');
  });
});

describe('canvasProEngine — mindmap, checklists, tables, flip, redlines, find/replace', () => {
  it('spawns mindmap child and sibling branches cleanly', () => {
    const root = createExcalidrawElement({ id: 'root', type: 'rectangle', x: 100, y: 200, width: 160, height: 70 });
    const c1 = spawnMindmapBranch([root], root, 'child');
    assert.equal(c1.node.mindmapParentId, 'root');
    const s2 = spawnMindmapBranch([root, c1.node, c1.arrow], c1.node, 'sibling');
    assert.equal(s2.node.mindmapParentId, 'root');
    assert.notEqual(s2.node.y, c1.node.y);
  });

  it('parses rich sticky lines and toggles checklist items', () => {
    const raw = '[ ] **Ship offline PWA**\n- *Test tables*\n[x] Done item';
    const lines = parseRichStickyLines(raw);
    assert.equal(lines[0].kind, 'checkbox');
    assert.equal(lines[0].checked, false);
    assert.equal(lines[0].bold, true);
    assert.equal(lines[0].displayText, 'Ship offline PWA');
    const toggled = toggleStickyChecklistLine(raw, 0);
    assert.ok(toggled.startsWith('[x] **Ship offline PWA**'));
  });

  it('creates, hit-tests, and mutates native tables', () => {
    const tbl = createTableElement(100, 100, 3, 3);
    const hit = hitTestTableCell(tbl, { x: 110, y: 150 });
    assert.ok(hit);
    assert.equal(hit.row, 1);
    assert.equal(hit.col, 0);
    const next = mutateTableData(tbl.tableData!, { kind: 'setCell', row: 1, col: 0, value: 'Latency' });
    assert.equal(next.rows[1][0], 'Latency');
    const expanded = mutateTableData(next, { kind: 'addRow' });
    assert.equal(expanded.rows.length, 4);
  });

  it('flips selection, computes distance redlines, finds & replaces text, and eases camera', () => {
    const a = createExcalidrawElement({ id: 'a', type: 'rectangle', x: 100, y: 100, width: 100, height: 60, text: 'Alpha Node' });
    const b = createExcalidrawElement({ id: 'b', type: 'rectangle', x: 260, y: 100, width: 100, height: 60, text: 'Beta Alpha' });

    const redlines = computeDistanceRedlines(a, b);
    assert.equal(redlines[0].distancePx, 60);

    const flipped = flipElements([a, b], ['a', 'b'], 'horizontal');
    assert.equal(flipped[0].x, 260);
    assert.equal(flipped[1].x, 100);

    const matches = findMatchingElements([a, b], 'alpha');
    assert.equal(matches.length, 2);
    const replaced = replaceTextInElements([a, b], 'Alpha', 'Gamma');
    assert.equal(replaced.replacedCount, 2);
    assert.equal(replaced.elements[0].text, 'Gamma Node');

    assert.ok(computeAutoFitTextHeight('A very long text block that wraps onto several lines inside a compact box', 120, 16, 60) > 60);
    assert.equal(stepInertialVelocity(0.1, 0.1).done, true);
    const midCam = interpolateViewport({ zoom: 1, scrollX: 0, scrollY: 0 }, { zoom: 2, scrollX: 100, scrollY: -50 }, 0.5);
    assert.equal(midCam.zoom, 1.5);
  });
});
