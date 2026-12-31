import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluateMathExpression } from './deckFormat';

test('Phase 3: evaluateMathExpression computes safe arithmetic like 760/2', () => {
  assert.equal(evaluateMathExpression('760/2'), 380);
  assert.equal(evaluateMathExpression('100 + 24 * 2'), 148);
  assert.equal(evaluateMathExpression('(100+20)/3'), 40);
  assert.equal(evaluateMathExpression('-0'), 0);
  assert.equal(evaluateMathExpression('1280px'), 1280);
  assert.equal(evaluateMathExpression('10/0'), null);
  assert.equal(evaluateMathExpression('abc'), null);
});

test('Phase 3: primitives support Mixed values, SectionHeader, AssetCard, and gallery route', () => {
  const numSrc = fs.readFileSync('src/components/deck/controls/ScrubbableNumberField.tsx', 'utf8');
  assert.ok(numSrc.includes('evaluateMathExpression'));
  assert.ok(numSrc.includes("mixed ? 'Mixed'"));
  assert.ok(fs.existsSync('src/components/deck/controls/SectionHeader.tsx'));
  assert.ok(fs.existsSync('src/components/deck/controls/AssetCard.tsx'));
  assert.ok(fs.existsSync('src/components/deck/DeckPrimitivesGallery.tsx'));
});
