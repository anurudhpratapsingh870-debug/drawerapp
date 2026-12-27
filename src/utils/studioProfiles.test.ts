import test from 'node:test';
import assert from 'node:assert/strict';
import { getStudioProfile, STUDIO_PROFILES } from '../studios/profiles/index.ts';

test('StudioProfiles isolate Schema, Sketch, and Workshop rules strictly', () => {
  const schema = getStudioProfile('pro');
  const sketch = getStudioProfile('sketch');
  const workshop = getStudioProfile('workshop');

  assert.equal(schema.id, 'schema');
  assert.equal(schema.defaultRoughness, 0);
  assert.equal(schema.defaultArrowRouting, 'elbow');
  assert.equal(schema.suppressesLegacySelectionQuickBar, true);
  assert.equal(schema.usesReadOnlyVersionHistory, true);
  assert.equal(schema.features.dslCodeEditor, true);
  assert.equal(schema.features.facilitationTimer, false);

  assert.equal(sketch.id, 'sketch');
  assert.equal(sketch.defaultRoughness, 1);
  assert.equal(sketch.suppressesLegacySelectionQuickBar, true);
  assert.equal(sketch.features.freehandBrushInspector, true);
  assert.equal(sketch.features.dslCodeEditor, false);

  assert.equal(workshop.id, 'workshop');
  assert.equal(workshop.suppressesLegacySelectionQuickBar, false);
  assert.equal(workshop.features.facilitationTimer, true);
  assert.equal(workshop.features.dotVoting, true);
  assert.equal(workshop.features.privateBrainstorm, true);

  // Immutability check: profiles cannot be mutated at runtime to bleed across apps
  assert.throws(() => {
    (STUDIO_PROFILES.pro as { defaultRoughness: number }).defaultRoughness = 2;
  }, TypeError);
});
