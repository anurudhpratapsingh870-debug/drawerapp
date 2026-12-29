import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSegmentIntersection,
  findPolylineCrossings,
  buildJumpArcPolylineSVGPath,
  getElbowSegmentHandles,
  hitTestElbowSegmentHandle,
} from './connectorRoutingEngine';

describe('connectorRoutingEngine', () => {
  it('detects perpendicular segment intersection accurately', () => {
    // Horizontal segment from (0, 50) to (100, 50)
    // Vertical segment from (50, 0) to (50, 100)
    const pt = computeSegmentIntersection(
      { x: 0, y: 50 },
      { x: 100, y: 50 },
      { x: 50, y: 0 },
      { x: 50, y: 100 }
    );
    assert.ok(pt);
    assert.equal(pt?.x, 50);
    assert.equal(pt?.y, 50);
  });

  it('rejects parallel and non-intersecting segments', () => {
    const parallel = computeSegmentIntersection(
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 20 },
      { x: 100, y: 20 }
    );
    assert.equal(parallel, null);

    const disjoint = computeSegmentIntersection(
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 50, y: 10 },
      { x: 50, y: 100 }
    );
    assert.equal(disjoint, null);
  });

  it('finds crossings along an orthogonal polyline', () => {
    const polylineA = [
      { x: 0, y: 50 },
      { x: 100, y: 50 },
    ];
    const polylineB = [
      { x: 30, y: 0 },
      { x: 30, y: 100 },
    ];
    const polylineC = [
      { x: 70, y: 0 },
      { x: 70, y: 100 },
    ];

    const crossings = findPolylineCrossings(polylineA, [polylineB, polylineC]);
    assert.equal(crossings.length, 2);
    assert.equal(crossings[0].point.x, 30);
    assert.equal(crossings[1].point.x, 70);
  });

  it('builds SVG path containing jump arcs for crossings', () => {
    const polyline = [
      { x: 0, y: 50 },
      { x: 100, y: 50 },
    ];
    const crossings = [
      { point: { x: 50, y: 50 }, segmentIndex: 0, t: 0.5 },
    ];

    const pathD = buildJumpArcPolylineSVGPath(polyline, crossings, 6);
    assert.ok(pathD.startsWith('M 0.0 50.0'));
    // Contains arc instruction 'A 6 6'
    assert.ok(pathD.includes('A 6 6'));
    assert.ok(pathD.endsWith('L 100.0 50.0'));
  });

  it('keeps nearby and duplicate crossings from drawing backwards', () => {
    const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    const crossings = [0.52, 0.5, 0.5].map(t => ({
      point: { x: t * 100, y: 0 }, segmentIndex: 0, t,
    }));
    const path = buildJumpArcPolylineSVGPath(line, crossings, 7);
    assert.equal((path.match(/ A /g) || []).length, 1);
    assert.ok(path.endsWith('L 100.0 0.0'));
  });

  it('computes and hit tests elbow segment midpoint handles', () => {
    const elbowPoints = [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 50, y: 100 },
      { x: 150, y: 100 },
    ];

    const handles = getElbowSegmentHandles(elbowPoints);
    assert.equal(handles.length, 3);
    assert.equal(handles[0].orientation, 'horizontal');
    assert.equal(handles[1].orientation, 'vertical');
    assert.equal(handles[2].orientation, 'horizontal');

    // Hit test middle vertical segment handle at (50, 50)
    const hit = hitTestElbowSegmentHandle(handles, { x: 50, y: 50 }, 8);
    assert.ok(hit);
    assert.equal(hit?.segmentIndex, 1);
    assert.equal(hit?.orientation, 'vertical');

    // Miss far away
    const miss = hitTestElbowSegmentHandle(handles, { x: 300, y: 300 }, 8);
    assert.equal(miss, null);
  });
});
