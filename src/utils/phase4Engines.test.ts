import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  BOARD_LOOK_KITS,
  DEFAULT_WORKSPACE_PERSONALIZATION,
  applyAutoBeautifyBoard,
  applyBoardLookToScene,
  computeTwoFingerPinchViewport,
  getNextKeyboardFocusElementId,
  sanitizeWorkspacePersonalization,
} from './personalizationEngine';
import { RoughDrawableCache, buildRoughDrawableKey } from './roughDrawableCache';
import type { Drawable } from 'roughjs/bin/core';
import { ExcalidrawAppState } from '../types/excalidraw';

const BASE_APP_STATE: ExcalidrawAppState = {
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
  hachureGap: 4,
};

test('applyBoardLookToScene transforms paper, theme, roughness, font & routing together', () => {
  const rect = createExcalidrawElement({
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 180,
    height: 80,
    text: 'API Gateway',
    roughness: 2,
  });
  const arrow = createExcalidrawElement({
    type: 'arrow',
    x: 280,
    y: 140,
    width: 120,
    height: 0,
    arrowRouting: 'straight',
  });

  const { elements, appStatePatch, kit } = applyBoardLookToScene(
    [rect, arrow],
    BASE_APP_STATE,
    'blueprint-dark'
  );

  assert.equal(kit.id, 'blueprint-dark');
  assert.equal(appStatePatch.theme, 'dark');
  assert.equal(appStatePatch.viewBackgroundColor, '#0f1115');
  assert.equal(appStatePatch.gridStyle, 'grid');
  assert.equal(elements[0].fontFamily, 3);
  assert.equal(elements[0].roughness, 0);
  assert.equal(elements[1].arrowRouting, 'elbow');
  assert.ok(BOARD_LOOK_KITS.length >= 5);
});

test('applyAutoBeautifyBoard untangles overlapping cards and computes centered fit viewport', () => {
  const a = createExcalidrawElement({
    id: 'n1',
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 160,
    height: 70,
    text: 'Input',
  });
  const b = createExcalidrawElement({
    id: 'n2',
    type: 'rectangle',
    x: 110,
    y: 105,
    width: 160,
    height: 70,
    text: 'Service',
  });
  const edge = createExcalidrawElement({
    id: 'e1',
    type: 'arrow',
    x: 260,
    y: 135,
    width: 50,
    height: 0,
    startBinding: { elementId: 'n1', focus: 0, gap: 4 },
    endBinding: { elementId: 'n2', focus: 0, gap: 4 },
  });

  const res = applyAutoBeautifyBoard([a, b, edge], 1200, 800, 'light');
  const nextA = res.elements.find((e) => e.id === 'n1')!;
  const nextB = res.elements.find((e) => e.id === 'n2')!;

  // Untangled nodes should no longer overlap horizontally
  assert.ok(Math.abs(nextB.x - nextA.x) >= 160);
  assert.ok(res.targetViewport !== null);
  assert.ok((res.targetViewport?.zoom ?? 0) > 0.2);
});

test('sanitizeWorkspacePersonalization rejects invalid values and keeps valid hidden tools', () => {
  const cleaned = sanitizeWorkspacePersonalization({
    toolbarPosition: 'left',
    uiDensity: 'large-touch',
    highContrast: true,
    uiTextScale: 125,
    handedness: 'left',
    defaultFeel: 'crisp',
    hiddenTools: ['laser', 'selection', 'eraser', 'laser'],
    defaultComplexityMode: 'simple',
  });

  assert.equal(cleaned.toolbarPosition, 'left');
  assert.equal(cleaned.uiDensity, 'large-touch');
  assert.equal(cleaned.highContrast, true);
  assert.equal(cleaned.uiTextScale, 125);
  assert.equal(cleaned.handedness, 'left');
  assert.equal(cleaned.defaultFeel, 'crisp');
  // 'selection' is a core non-hideable tool and duplicate 'laser' should be deduped
  assert.deepEqual(cleaned.hiddenTools, ['laser', 'eraser']);

  const fallback = sanitizeWorkspacePersonalization({
    toolbarPosition: 'invalid' as never,
    uiTextScale: 999 as never,
  });
  assert.equal(fallback.toolbarPosition, DEFAULT_WORKSPACE_PERSONALIZATION.toolbarPosition);
  assert.equal(fallback.uiTextScale, 100);
});

test('getNextKeyboardFocusElementId cycles in reading order forward and reverse', () => {
  const bottomRight = createExcalidrawElement({ id: 'br', type: 'rectangle', x: 400, y: 300, width: 100, height: 60 });
  const topLeft = createExcalidrawElement({ id: 'tl', type: 'rectangle', x: 50, y: 40, width: 100, height: 60 });
  const topRight = createExcalidrawElement({ id: 'tr', type: 'rectangle', x: 350, y: 50, width: 100, height: 60 });
  const list = [bottomRight, topLeft, topRight];

  assert.equal(getNextKeyboardFocusElementId(list, null, false)?.id, 'tl');
  assert.equal(getNextKeyboardFocusElementId(list, 'tl', false)?.id, 'tr');
  assert.equal(getNextKeyboardFocusElementId(list, 'tr', false)?.id, 'br');
  assert.equal(getNextKeyboardFocusElementId(list, 'br', false)?.id, 'tl');
  assert.equal(getNextKeyboardFocusElementId(list, 'tl', true)?.id, 'br');
});

test('computeTwoFingerPinchViewport scales zoom and preserves anchor world point under midpoint', () => {
  const startTouches = { x1: 100, y1: 200, x2: 200, y2: 200 }; // dist 100, mid (150, 200)
  const currentTouches = { x1: 50, y1: 220, x2: 250, y2: 220 }; // dist 200 (2x zoom), mid (150, 220)
  const startVp = { zoom: 1, scrollX: 50, scrollY: 40 };

  const next = computeTwoFingerPinchViewport(startTouches, currentTouches, startVp);
  assert.equal(next.zoom, 2);

  // World point under start midpoint (150, 200) was ((150-50)/1, (200-40)/1) = (100, 160)
  // After zoom=2 and midpoint=(150, 220), screen pos of (100, 160) must be (150, 220)
  const screenX = 100 * next.zoom + next.scrollX;
  const screenY = 160 * next.zoom + next.scrollY;
  assert.ok(Math.abs(screenX - 150) < 0.001);
  assert.ok(Math.abs(screenY - 220) < 0.001);
});

test('RoughDrawableCache caches hits, avoids recomputation, and evicts oldest entry at capacity', () => {
  const cache = new RoughDrawableCache(64);
  let builds = 0;
  const makeFake = (shape: string): Drawable => {
    builds += 1;
    return { shape, sets: [], options: { maxRandomnessOffset: 2, roughness: 1, bowing: 1, stroke: '#000', strokeWidth: 1, curveTightness: 0, curveFitting: 0.95, curveStepCount: 9, fillStyle: 'hachure', fillWeight: -1, hachureAngle: -41, hachureGap: -1, dashOffset: -1, dashGap: -1, zigzagOffset: -1, seed: 1, disableMultiStroke: false, disableMultiStrokeFill: false, preserveVertices: false, fillShapeRoughnessGain: 0.8 } };
  };

  const k1 = buildRoughDrawableKey(['rect', 'el1', 100, 80, '#000', 1]);
  const d1 = cache.getOrCreate(k1, () => makeFake('rect-1'));
  const d1Again = cache.getOrCreate(k1, () => makeFake('rect-1-dup'));

  assert.equal(d1, d1Again);
  assert.equal(builds, 1);
  assert.equal(cache.stats.hits, 1);
  assert.equal(cache.stats.misses, 1);

  for (let i = 0; i < 70; i++) {
    cache.getOrCreate(`item-${i}`, () => makeFake(`s-${i}`));
  }
  assert.equal(cache.size, 64);
});
