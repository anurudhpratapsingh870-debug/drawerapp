import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExcalidrawElement } from '../types/excalidraw';
import {
  hasLegacySketchElements,
  normalizeElementsToCrispVector,
} from './schemaCanvasNormalizer';
import { extractArchitectureModels } from './architectGovernanceEngine';
import { generateArchitectDesignDoc } from './architectMapEngine';

function makeRect(overrides: Partial<ExcalidrawElement> = {}): ExcalidrawElement {
  return {
    id: 'rect_1',
    type: 'rectangle',
    x: 10,
    y: 10,
    width: 140,
    height: 60,
    angle: 0,
    strokeColor: '#111216',
    backgroundColor: '#ffffff',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    strokeStyle: 'solid',
    roughness: 0,
    bowing: 0,
    opacity: 100,
    seed: 1,
    version: 1,
    versionNonce: 1,
    isDeleted: false,
    groupIds: [],
    fontFamily: 7,
    fontSize: 15,
    text: 'API Gateway',
    ...overrides,
  } as ExcalidrawElement;
}

test('hasLegacySketchElements detects roughness, hachure, hand-drawn font, and gradients', () => {
  assert.equal(hasLegacySketchElements([makeRect()]), false);
  assert.equal(hasLegacySketchElements([makeRect({ roughness: 1 })]), true);
  assert.equal(hasLegacySketchElements([makeRect({ fillStyle: 'hachure' })]), true);
  assert.equal(hasLegacySketchElements([makeRect({ fontFamily: 1 })]), true);
  assert.equal(
    hasLegacySketchElements([makeRect({ backgroundColor: 'linear-gradient(#fff, #dbeafe)' })]),
    true
  );
});

test('normalizeElementsToCrispVector converts legacy shapes while keeping text and ids', () => {
  const legacy = [
    makeRect({
      id: 'el_a',
      text: 'Ingress',
      roughness: 2,
      bowing: 1,
      fillStyle: 'hachure',
      backgroundColor: '#dbeafe',
      strokeColor: '#2563eb',
      strokeWidth: 2,
      fontFamily: 1,
    }),
  ];
  const { elements, changedCount } = normalizeElementsToCrispVector(legacy, 'light');
  assert.equal(changedCount, 1);
  assert.equal(elements[0].id, 'el_a');
  assert.equal(elements[0].text, 'Ingress');
  assert.equal(elements[0].roughness, 0);
  assert.equal(elements[0].bowing, 0);
  assert.equal(elements[0].fillStyle, 'solid');
  assert.equal(elements[0].backgroundColor, '#ffffff');
  assert.equal(elements[0].strokeColor, '#111216');
  assert.equal(elements[0].strokeWidth, 1.5);
  assert.equal(elements[0].fontFamily, 7);
});

test('extractArchitectureModels reads containerId child text and emits honest em-dash instead of fake filler', () => {
  const box = makeRect({ id: 'box_1', text: '' });
  const label = {
    ...makeRect({ id: 'txt_1', type: 'text', text: 'Billing Worker' }),
    containerId: 'box_1',
  } as ExcalidrawElement;
  const models = extractArchitectureModels([box, label]);
  assert.equal(models.length, 1);
  assert.equal(models[0].name, 'Billing Worker');
  assert.equal(models[0].technology, '—');
  assert.equal(models[0].owner, '—');
  const doc = generateArchitectDesignDoc('Payments', [box, label]);
  assert.ok(!doc.includes('Unspecified'));
  assert.ok(!doc.includes('Platform Team'));
  assert.ok(doc.includes('Billing Worker'));
});
