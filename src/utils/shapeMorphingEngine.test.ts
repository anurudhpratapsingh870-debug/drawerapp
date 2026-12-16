import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextMorphedShape,
  morphElementShape,
  isPolygonClosure,
  closePolygonPoints,
  isPointInPolygon,
  isElementInLassoPolygon,
} from './shapeMorphingEngine';
import { createExcalidrawElement } from './excalidrawEngine';

describe('shapeMorphingEngine', () => {
  it('cycles shapes in the correct forward sequence via Tab', () => {
    // Sharp rectangle -> Ellipse
    const r1 = getNextMorphedShape('rectangle', false);
    assert.equal(r1.type, 'ellipse');

    // Ellipse -> Diamond
    const r2 = getNextMorphedShape('ellipse', false);
    assert.equal(r2.type, 'diamond');

    // Diamond -> Rounded rectangle
    const r3 = getNextMorphedShape('diamond', false);
    assert.equal(r3.type, 'rectangle');
    assert.equal(r3.roundness, true);

    // Rounded rectangle -> Sticky
    const r4 = getNextMorphedShape('rectangle', true);
    assert.equal(r4.type, 'sticky');

    // Sticky -> Sharp rectangle
    const r5 = getNextMorphedShape('sticky', false);
    assert.equal(r5.type, 'rectangle');
    assert.equal(r5.roundness, false);
  });

  it('cycles shapes backward via Shift+Tab', () => {
    const prev = getNextMorphedShape('ellipse', false, true);
    assert.equal(prev.type, 'rectangle');
    assert.equal(prev.roundness, false);
  });

  it('morphs an ExcalidrawElement while preserving text and coordinates', () => {
    const el = createExcalidrawElement({
      id: 'test-el-1',
      type: 'rectangle',
      roundness: false,
      x: 100,
      y: 120,
      width: 140,
      height: 80,
      text: 'User Onboarding',
    });

    const morphed = morphElementShape(el);
    assert.equal(morphed.type, 'ellipse');
    assert.equal(morphed.x, 100);
    assert.equal(morphed.y, 120);
    assert.equal(morphed.width, 140);
    assert.equal(morphed.height, 80);
    assert.equal(morphed.text, 'User Onboarding');
  });

  it('detects polygon closure when start and end points meet within threshold', () => {
    const openStroke = [
      { x: 10, y: 10 },
      { x: 50, y: 10 },
      { x: 50, y: 50 },
      { x: 10, y: 50 },
      { x: 40, y: 30 },
    ];
    assert.equal(isPolygonClosure(openStroke, 14), false);

    const closedStroke = [
      { x: 10, y: 10 },
      { x: 50, y: 10 },
      { x: 50, y: 50 },
      { x: 10, y: 50 },
      { x: 14, y: 12 }, // 4.4px away from (10, 10)
    ];
    assert.equal(isPolygonClosure(closedStroke, 14), true);

    const closedPoints = closePolygonPoints(closedStroke);
    assert.deepEqual(closedPoints[closedPoints.length - 1], closedPoints[0]);
  });

  it('determines whether a point or element lies within a lasso polygon', () => {
    // 100x100 square polygon
    const polygon = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];

    assert.equal(isPointInPolygon({ x: 50, y: 50 }, polygon), true);
    assert.equal(isPointInPolygon({ x: 150, y: 50 }, polygon), false);

    const insideEl = createExcalidrawElement({
      id: 'inside-1',
      type: 'rectangle',
      x: 20,
      y: 20,
      width: 30,
      height: 30,
    });
    assert.equal(isElementInLassoPolygon(insideEl, polygon), true);

    const outsideEl = createExcalidrawElement({
      id: 'outside-1',
      type: 'rectangle',
      x: 200,
      y: 200,
      width: 50,
      height: 50,
    });
    assert.equal(isElementInLassoPolygon(outsideEl, polygon), false);
  });
});
