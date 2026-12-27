import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds } from './excalidrawGeometry';
import {
  buildSceneGraph,
  wouldCreateFrameCycle,
  getFrameDescendants,
  findEnclosingFrameId,
  reparentElements,
  getEffectiveClipBounds,
} from './canvasSceneGraph';
import { computeEqualGapSnaps } from './canvasEqualGapEngine';
import {
  createHistoryState,
  pushHistorySnapshot,
  undoHistory,
  redoHistory,
} from './canvasHistoryManager';
import {
  serializeCanvasClipboard,
  parseCanvasClipboardJson,
  materializePastedElements,
} from './canvasClipboardSerializer';
import { drawSnapAndEqualGapOverlay } from './canvasSnapOverlay';
import {
  ElementBitmapCache,
  Path2DCache,
  buildElementCacheKey,
  getZoomCacheBucket,
} from './canvasOffscreenCache';
import {
  hasLegacySketchElements,
  normalizeElementsToCrispVector,
} from './schemaCanvasNormalizer';

function makeEl(overrides: Partial<ExcalidrawElement> & { id: string }): ExcalidrawElement {
  return {
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    angle: 0,
    strokeColor: '#1e1e1e',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: true,
    seed: 1,
    version: 1,
    isDeleted: false,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// SceneGraph
// ---------------------------------------------------------------------------
test('SceneGraph builds roots, children, ignores deleted elements', () => {
  const f1 = makeEl({ id: 'f1', type: 'frame', x: 0, y: 0, width: 400, height: 300 });
  const c1 = makeEl({ id: 'c1', frameId: 'f1', x: 20, y: 20 });
  const deleted = makeEl({ id: 'del', frameId: 'f1', isDeleted: true });
  const orphan = makeEl({ id: 'orphan', frameId: 'missing' });

  const graph = buildSceneGraph([f1, c1, deleted, orphan]);
  assert.equal(graph.byId.has('del'), false);
  assert.deepEqual(
    graph.roots.map((e) => e.id),
    ['f1', 'orphan']
  );
  assert.deepEqual(
    graph.childrenByFrameId.get('f1')?.map((e) => e.id),
    ['c1']
  );
});

test('SceneGraph prevents self, direct, and deep frame cycles', () => {
  const a = makeEl({ id: 'a', type: 'frame', frameId: 'c' });
  const b = makeEl({ id: 'b', type: 'frame', frameId: 'a' });
  const c = makeEl({ id: 'c', type: 'frame', frameId: 'b' });
  const root = makeEl({ id: 'root', type: 'frame' });
  const child = makeEl({ id: 'child', type: 'frame', frameId: 'root' });

  const graph = buildSceneGraph([a, b, c, root, child]);
  assert.equal(wouldCreateFrameCycle(graph, 'root', 'root'), true);
  assert.equal(wouldCreateFrameCycle(graph, 'root', 'child'), true);
  assert.equal(wouldCreateFrameCycle(graph, 'child', 'root'), false);
  assert.equal(wouldCreateFrameCycle(graph, 'a', 'c'), true);
});

test('SceneGraph collects descendants in stable z-order', () => {
  const f1 = makeEl({ id: 'f1', type: 'frame' });
  const f2 = makeEl({ id: 'f2', type: 'frame', frameId: 'f1' });
  const r1 = makeEl({ id: 'r1', frameId: 'f2' });
  const r2 = makeEl({ id: 'r2', frameId: 'f1' });

  const graph = buildSceneGraph([f1, r1, f2, r2]);
  assert.deepEqual(
    getFrameDescendants(graph, 'f1').map((e) => e.id),
    ['r1', 'f2', 'r2']
  );
});

test('SceneGraph finds topmost enclosing frame and skips cycles', () => {
  const outer = makeEl({ id: 'outer', type: 'frame', x: 0, y: 0, width: 500, height: 500 });
  const inner = makeEl({ id: 'inner', type: 'frame', x: 50, y: 50, width: 200, height: 200 });
  const item = makeEl({ id: 'item', x: 80, y: 80, width: 40, height: 40 });
  const outside = makeEl({ id: 'outside', x: 600, y: 600, width: 40, height: 40 });

  const graph = buildSceneGraph([outer, inner, item, outside]);
  assert.equal(findEnclosingFrameId(graph, item), 'inner');
  assert.equal(findEnclosingFrameId(graph, item, new Set(['inner'])), 'outer');
  assert.equal(findEnclosingFrameId(graph, outside), null);
});

test('SceneGraph reparents immutably and refuses cyclical reparenting', () => {
  const outer = makeEl({ id: 'outer', type: 'frame' });
  const inner = makeEl({ id: 'inner', type: 'frame', frameId: 'outer' });
  const box = makeEl({ id: 'box' });
  const original = [outer, inner, box];

  const unchanged = reparentElements(original, ['outer'], 'outer');
  assert.equal(unchanged, original);

  const moved = reparentElements(original, ['box'], 'inner');
  assert.notEqual(moved, original);
  assert.equal(original[2].frameId, undefined);
  assert.equal(moved[2].frameId, 'inner');

  const detached = reparentElements(moved, ['box'], null);
  assert.equal(detached[2].frameId, undefined);
});

test('SceneGraph intersects nested frame clip bounds', () => {
  const outer = makeEl({ id: 'outer', type: 'frame', x: 0, y: 0, width: 200, height: 200 });
  const inner = makeEl({
    id: 'inner',
    type: 'frame',
    frameId: 'outer',
    x: 100,
    y: 50,
    width: 200,
    height: 100,
  });
  const child = makeEl({ id: 'child', frameId: 'inner', x: 120, y: 60, width: 50, height: 50 });

  const graph = buildSceneGraph([outer, inner, child]);
  const clip = getEffectiveClipBounds(graph, child);
  assert.ok(clip);
  assert.equal(clip.minX, 100);
  assert.equal(clip.minY, 50);
  assert.equal(clip.maxX, 200);
  assert.equal(clip.maxY, 150);
  assert.equal(clip.width, 100);
  assert.equal(clip.height, 100);
});

// ---------------------------------------------------------------------------
// Equal-Gap Engine
// ---------------------------------------------------------------------------
test('EqualGapEngine snaps moving element centered between siblings [L, moving, R]', () => {
  const left = makeEl({ id: 'L', x: 0, y: 0, width: 100, height: 60 });
  const right = makeEl({ id: 'R', x: 260, y: 0, width: 100, height: 60 });
  // Equal gap between L (maxX=100) and R (minX=260) for width=60 is (160 - 60)/2 = 50 -> minX=150
  const moving = getNormalizedBounds(makeEl({ id: 'M', x: 153, y: 0, width: 60, height: 60 }));

  const res = computeEqualGapSnaps(moving, [left, right], { threshold: 6 });
  assert.equal(res.snappedX, true);
  assert.equal(res.dx, -3);
  assert.equal(res.indicators.length, 1);
  assert.equal(res.indicators[0].axis, 'x');
  assert.equal(res.indicators[0].gapPx, 50);
});

test('EqualGapEngine snaps trailing [L1, L2, moving] and leading [moving, R1, R2]', () => {
  const l1 = makeEl({ id: 'L1', x: 0, y: 0, width: 100, height: 60 });
  const l2 = makeEl({ id: 'L2', x: 140, y: 0, width: 100, height: 60 }); // gap=40
  const trailing = getNormalizedBounds(makeEl({ id: 'T', x: 277, y: 0, width: 100, height: 60 }));
  const trailRes = computeEqualGapSnaps(trailing, [l1, l2], { threshold: 6 });
  assert.equal(trailRes.snappedX, true);
  assert.equal(trailRes.dx, 3);
  assert.equal(trailRes.indicators[0].gapPx, 40);

  const r1 = makeEl({ id: 'R1', x: 200, y: 0, width: 100, height: 60 });
  const r2 = makeEl({ id: 'R2', x: 330, y: 0, width: 100, height: 60 }); // gap=30
  const leading = getNormalizedBounds(makeEl({ id: 'H', x: 74, y: 0, width: 100, height: 60 }));
  const leadRes = computeEqualGapSnaps(leading, [r1, r2], { threshold: 6 });
  assert.equal(leadRes.snappedX, true);
  assert.equal(leadRes.dx, -4);
  assert.equal(leadRes.indicators[0].gapPx, 30);
});

test('EqualGapEngine snaps vertical equal gaps and ignores arrows/deleted/hidden', () => {
  const t1 = makeEl({ id: 'T1', x: 0, y: 0, width: 100, height: 50 });
  const t2 = makeEl({ id: 'T2', x: 0, y: 150, width: 100, height: 50 });
  const ignoredArrow = makeEl({ id: 'A', type: 'arrow', x: 0, y: 80, width: 100, height: 20 });
  const ignoredHidden = makeEl({ id: 'H', isHidden: true, x: 0, y: 80, width: 100, height: 20 });
  const ignoredDeleted = makeEl({ id: 'D', isDeleted: true, x: 0, y: 80, width: 100, height: 20 });
  // Equal gap between T1(maxY=50) and T2(minY=150) for height=40 is 30 -> minY=80
  const moving = getNormalizedBounds(makeEl({ id: 'M', x: 0, y: 82, width: 100, height: 40 }));

  const res = computeEqualGapSnaps(
    moving,
    [t1, t2, ignoredArrow, ignoredHidden, ignoredDeleted],
    { threshold: 6 }
  );
  assert.equal(res.snappedY, true);
  assert.equal(res.dy, -2);
  assert.equal(res.indicators[0].axis, 'y');
  assert.equal(res.indicators[0].gapPx, 30);
});

test('EqualGapEngine falls back to parent-frame midline snapping', () => {
  const parentFrameBounds = getNormalizedBounds(
    makeEl({ id: 'F', type: 'frame', x: 0, y: 0, width: 400, height: 300 })
  );
  const moving = getNormalizedBounds(makeEl({ id: 'M', x: 153, y: 122, width: 100, height: 60 }));

  const res = computeEqualGapSnaps(moving, [], { threshold: 6, parentFrameBounds });
  assert.equal(res.snappedX, true);
  assert.equal(res.snappedY, true);
  assert.equal(res.dx, -3);
  assert.equal(res.dy, -2);
  assert.equal(res.midlineSnapX, 200);
  assert.equal(res.midlineSnapY, 150);
});

// ---------------------------------------------------------------------------
// History Manager
// ---------------------------------------------------------------------------
test('HistoryManager supports push, undo, redo, and truncates future on new edit', () => {
  let state = createHistoryState<number>(10);
  state = pushHistorySnapshot(state, 0, 'init', { now: 100 });
  state = pushHistorySnapshot(state, 1, 'step1', { now: 200 });

  const u1 = undoHistory(state, 2);
  assert.equal(u1.snapshot, 1);
  assert.equal(u1.label, 'step1');

  const r1 = redoHistory(u1.state, 1);
  assert.equal(r1.snapshot, 2);

  const u2 = undoHistory(r1.state, 2);
  const branched = pushHistorySnapshot(u2.state, 99, 'branch', { now: 1000 });
  assert.equal(branched.future.length, 0);
});

test('HistoryManager coalesces rapid edits inside window and enforces maxDepth', () => {
  let state = createHistoryState<string>(5);
  state = pushHistorySnapshot(state, 'v0', 'drag', {
    coalesceKey: 'drag-1',
    coalesceWindowMs: 450,
    now: 1000,
  });
  state = pushHistorySnapshot(state, 'v1', 'drag', {
    coalesceKey: 'drag-1',
    coalesceWindowMs: 450,
    now: 1200,
  });
  assert.equal(state.past.length, 1);

  state = pushHistorySnapshot(state, 'v2', 'drag', {
    coalesceKey: 'drag-1',
    coalesceWindowMs: 450,
    now: 1600,
  });
  assert.equal(state.past.length, 2);

  for (let i = 0; i < 10; i++) {
    state = pushHistorySnapshot(state, `x${i}`, `edit-${i}`, { now: 2000 + i * 1000 });
  }
  assert.equal(state.past.length, 5);
  assert.equal(state.past[0].snapshot, 'x5');
});

// ---------------------------------------------------------------------------
// Clipboard Serializer
// ---------------------------------------------------------------------------
test('ClipboardSerializer deep-clones envelope and parses safely', () => {
  const original = makeEl({
    id: 'a',
    points: [{ x: 0, y: 0 }, { x: 10, y: 10 }],
    groupIds: ['g1'],
    startBinding: { elementId: 't1', focus: 0, gap: 4 },
  });
  const env = serializeCanvasClipboard([original]);
  original.points![0].x = 999;
  original.groupIds!.push('mutated');
  original.startBinding!.elementId = 'changed';

  assert.equal(env.elements[0].points![0].x, 0);
  assert.deepEqual(env.elements[0].groupIds, ['g1']);
  assert.equal(env.elements[0].startBinding?.elementId, 't1');

  const roundTrip = parseCanvasClipboardJson(JSON.stringify(env));
  assert.ok(roundTrip && roundTrip.length === 1);
  assert.equal(parseCanvasClipboardJson('not json'), null);
  assert.equal(parseCanvasClipboardJson('{"type":"other"}'), null);
});

test('ClipboardSerializer remaps IDs, frameIds, groupIds, internal bindings, and drops external bindings', () => {
  const frame = makeEl({ id: 'f1', type: 'frame', x: 0, y: 0, width: 300, height: 200 });
  const a = makeEl({ id: 'a', frameId: 'f1', groupIds: ['grpA'], locked: true, x: 10, y: 10 });
  const b = makeEl({ id: 'b', frameId: 'f1', groupIds: ['grpA'], x: 150, y: 10 });
  const arrowInternal = makeEl({
    id: 'arr1',
    type: 'arrow',
    startBinding: { elementId: 'a', focus: 0, gap: 4 },
    endBinding: { elementId: 'b', focus: 0, gap: 4 },
  });
  const arrowExternal = makeEl({
    id: 'arr2',
    type: 'arrow',
    frameId: 'outside-frame',
    startBinding: { elementId: 'a', focus: 0, gap: 4 },
    endBinding: { elementId: 'outside-shape', focus: 0, gap: 4 },
  });

  let seq = 0;
  const pasted = materializePastedElements(
    [frame, a, b, arrowInternal, arrowExternal],
    {
      offsetX: 20,
      offsetY: 30,
      dropExternalBindings: true,
      unlockPasted: true,
      idFactory: (prefix = 'el') => `${prefix}_${++seq}`,
    }
  );

  const [pf, pa, pb, pInt, pExt] = pasted;
  assert.notEqual(pf.id, 'f1');
  assert.equal(pa.frameId, pf.id);
  assert.equal(pb.frameId, pf.id);
  assert.equal(pa.groupIds?.[0], pb.groupIds?.[0]);
  assert.notEqual(pa.groupIds?.[0], 'grpA');
  assert.equal(pa.locked, false);
  assert.equal(pa.x, 30);
  assert.equal(pa.y, 40);
  assert.equal(pInt.startBinding?.elementId, pa.id);
  assert.equal(pInt.endBinding?.elementId, pb.id);
  assert.equal(pExt.frameId, undefined);
  assert.equal(pExt.startBinding?.elementId, pa.id);
  assert.equal(pExt.endBinding, null);
});

// ---------------------------------------------------------------------------
// Snap & Equal-Gap Overlay Renderer
// ---------------------------------------------------------------------------

test('drawSnapAndEqualGapOverlay draws snap guides, midline guides, calipers, and spacing pills', () => {
  const calls: string[] = [];
  const texts: string[] = [];
  let dashState: number[] = [];

  const mockCtx = {
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    beginPath: () => calls.push('beginPath'),
    moveTo: () => calls.push('moveTo'),
    lineTo: () => calls.push('lineTo'),
    stroke: () => calls.push('stroke'),
    fill: () => calls.push('fill'),
    rect: () => calls.push('rect'),
    roundRect: () => calls.push('roundRect'),
    setLineDash: (d: number[]) => {
      dashState = d;
      calls.push(`dash:${d.length}`);
    },
    measureText: (t: string) => ({ width: t.length * 6 }),
    fillText: (t: string) => texts.push(t),
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
  } as unknown as CanvasRenderingContext2D;

  // Empty overlay should be a no-op
  drawSnapAndEqualGapOverlay({
    ctx: mockCtx,
    zoom: 1,
    accentHex: '#ec4899',
    snapGuides: [],
    equalGapIndicators: [],
    midlineSnapX: null,
    midlineSnapY: null,
    midlineFrameBounds: null,
  });
  assert.equal(calls.length, 0);

  // Full overlay draws dashed guides, midline, calipers, and numeric pill labels
  const frameBounds = getNormalizedBounds(
    makeEl({ id: 'f', type: 'frame', x: 0, y: 0, width: 400, height: 300 })
  );
  drawSnapAndEqualGapOverlay({
    ctx: mockCtx,
    zoom: 2,
    accentHex: '#ec4899',
    snapGuides: [{ orientation: 'vertical', position: 100, start: 0, end: 200 }],
    equalGapIndicators: [
      {
        axis: 'x',
        gapPx: 40,
        segments: [
          { from: 100, to: 140, crossCoord: 50 },
          { from: 200, to: 240, crossCoord: 50 },
        ],
      },
    ],
    midlineSnapX: 200,
    midlineSnapY: null,
    midlineFrameBounds: frameBounds,
  });

  assert.equal(calls[0], 'save');
  assert.equal(calls[calls.length - 1], 'restore');
  assert.deepEqual(texts, ['40', '40']);
  assert.equal(dashState.length, 0); // reset to solid for calipers
  assert.ok(calls.filter((c) => c === 'roundRect').length === 2);
});

// ---------------------------------------------------------------------------
// Offscreen Element Bitmap Cache
// ---------------------------------------------------------------------------
test('ElementBitmapCache buckets zoom LOD, tracks hits/misses, evicts LRU, and invalidates by elementId', () => {
  assert.equal(getZoomCacheBucket(0.92), 1.0);
  assert.equal(getZoomCacheBucket(1.18), 1.0);
  assert.equal(getZoomCacheBucket(1.6), 1.5);
  assert.equal(getZoomCacheBucket(4.8), 4.0);

  const el = makeEl({ id: 'card-1', version: 2, width: 120, height: 80, text: 'Hello' });
  const kLight = buildElementCacheKey(el, 1.02, 'light');
  const kLightSameBucket = buildElementCacheKey(el, 1.15, 'light');
  const kDark = buildElementCacheKey(el, 1.02, 'dark');
  assert.equal(kLight, kLightSameBucket);
  assert.notEqual(kLight, kDark);

  const cache = new ElementBitmapCache<string>({ maxEntries: 16, maxBytes: 1024 * 1024 });
  assert.equal(cache.get(kLight), null);
  cache.set(kLight, 'bmp-light', 2048);
  assert.equal(cache.get(kLight), 'bmp-light');
  assert.equal(cache.getStats().hits, 1);
  assert.equal(cache.getStats().misses, 1);

  cache.set(kDark, 'bmp-dark', 2048);
  const removed = cache.invalidateElement('card-1');
  assert.equal(removed, 2);
  assert.equal(cache.getStats().size, 0);

  // LRU eviction when exceeding maxEntries (min 16)
  for (let i = 0; i < 20; i++) {
    cache.set(`el_${i}|v1`, `bmp-${i}`, 1024);
  }
  assert.equal(cache.getStats().size, 16);
  assert.equal(cache.getStats().evictions, 4);
  assert.equal(cache.get('el_0|v1'), null);
  assert.equal(cache.get('el_19|v1'), 'bmp-19');
});

// ---------------------------------------------------------------------------
// Path2DCache & Schema Legacy Gradient Normalizer
// ---------------------------------------------------------------------------
test('Path2DCache compiles once, serves hits, and evicts LRU entries', () => {
  const origPath2D = (globalThis as unknown as { Path2D?: unknown }).Path2D;
  let compiledCount = 0;
  (globalThis as unknown as { Path2D: unknown }).Path2D = class FakePath2D {
    d: string;
    constructor(d: string) {
      compiledCount += 1;
      this.d = d;
    }
  };
  try {
    const cache = new Path2DCache(64);
    const p1 = cache.get('M 0 0 L 10 10');
    const p2 = cache.get('M 0 0 L 10 10');
    assert.equal(p1, p2);
    assert.equal(compiledCount, 1);
    assert.equal(cache.getStats().hits, 1);
    assert.equal(cache.getStats().misses, 1);

    for (let i = 0; i < 70; i++) {
      cache.get(`M 0 0 L ${i} ${i}`);
    }
    assert.equal(cache.getStats().size, 64);
  } finally {
    (globalThis as unknown as { Path2D?: unknown }).Path2D = origPath2D;
  }
});

test('schemaCanvasNormalizer detects and upgrades legacy gradient & sketchy boxes', () => {
  const legacyBox = makeEl({
    id: 'legacy-1',
    type: 'rectangle',
    fillStyle: 'gradient',
    backgroundColor: '#eff6ff',
    strokeColor: '#2563eb',
    strokeWidth: 2,
    roughness: 1,
    gradientEndColor: '#dbeafe',
    gradientConfig: {
      kind: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#eff6ff' },
        { offset: 1, color: '#dbeafe' },
      ],
    },
    fontFamily: 1,
  });

  assert.equal(hasLegacySketchElements([legacyBox]), true);
  const { elements: upgraded, changedCount } = normalizeElementsToCrispVector([legacyBox], 'light');
  assert.equal(changedCount, 1);
  assert.equal(upgraded[0].fillStyle, 'solid');
  assert.equal(upgraded[0].backgroundColor, '#ffffff');
  assert.equal(upgraded[0].strokeColor, '#111216');
  assert.equal(upgraded[0].strokeWidth, 1.5);
  assert.equal(upgraded[0].roughness, 0);
  assert.equal(upgraded[0].gradientConfig, undefined);
  assert.equal(upgraded[0].gradientEndColor, undefined);
  assert.equal(upgraded[0].fontFamily, 7);
  assert.equal(hasLegacySketchElements(upgraded), false);
});
