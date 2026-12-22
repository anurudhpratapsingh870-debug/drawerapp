import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESET_BRAND_KITS,
  applyBrandKitToElements,
  buildBrandPaletteRamp,
  computeWorkspaceLiveVariables,
  createMasterSymbolFromElement,
  createPortalElementForScene,
  instantiateMasterSymbol,
  propagateMasterSymbolToElements,
  resolveVariableTemplate,
} from './unifiedGraphEngine';
import { createExcalidrawElement } from './excalidrawEngine';
import { INITIAL_SCENES } from '../data/seedWorkspace';
import { MAGIC_RESIZE_FORMATS, reflowElementsToFormat } from './creativeTemplatesCatalog';

test('Brand palette ramp generates 6 balanced shade steps from primary hex', () => {
  const ramp = buildBrandPaletteRamp('#3b4be0');
  assert.equal(ramp.length, 6);
  assert.equal(ramp[0].step, 50);
  assert.equal(ramp[3].hex, '#3b4be0');
  assert.equal(ramp[5].step, 900);
});

test('Live Unified Graph aggregates workspace variables across Plan, Schema, Flow & Frame', () => {
  const kit = PRESET_BRAND_KITS[1];
  const vars = computeWorkspaceLiveVariables(INITIAL_SCENES, kit, [
    { key: 'custom_goal', label: 'Goal', value: 'Ship Q3', sourceStudio: 'workspace' },
  ]);
  const map = Object.fromEntries(vars.map((v) => [v.key, v.value]));
  assert.equal(map.active_brand, kit.name);
  assert.equal(map.custom_goal, 'Ship Q3');
  assert.ok(Number(map.board_count) >= 1);

  const resolved = resolveVariableTemplate('Brand: $active_brand | Goal: $custom_goal', vars);
  assert.equal(resolved, `Brand: ${kit.name} | Goal: Ship Q3`);
});

test('Brand Kit propagates colors, fonts, and radii onto token-bound canvas elements', () => {
  const kit = PRESET_BRAND_KITS[2]; // Viridian
  const card = createExcalidrawElement({
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 200,
    height: 100,
    strokeColor: '#000000',
    backgroundColor: '#ffffff',
    brandTokenBindings: { fillToken: 'primary', strokeToken: 'accent', textToken: 'onPrimary' },
  });
  const [updated] = applyBrandKitToElements([card], kit, true);
  assert.equal(updated.backgroundColor, kit.primaryColor);
  assert.equal(updated.strokeColor, kit.accentColor);
  assert.equal(updated.textColor, '#ffffff');
  assert.equal(updated.borderRadius, kit.cornerRadiusPx);
});

test('Master Symbols instantiate and propagate master styling updates across instances', () => {
  const baseBtn = createExcalidrawElement({
    type: 'rectangle',
    x: 40,
    y: 40,
    width: 140,
    height: 44,
    backgroundColor: '#3b4be0',
    strokeColor: '#3b4be0',
    name: 'Primary CTA',
  });
  const symbol = createMasterSymbolFromElement(baseBtn, 'frame', 'UI Component');
  const inst = instantiateMasterSymbol(symbol, { x: 300, y: 200 });
  assert.ok(inst.tags?.includes(`symbol:${symbol.id}`));

  // Edit master symbol color and propagate
  const editedSymbol = {
    ...symbol,
    templateElement: { ...symbol.templateElement, backgroundColor: '#9a3412', borderRadius: 20 },
  };
  const { elements: propagated, updatedCount } = propagateMasterSymbolToElements([inst], editedSymbol);
  assert.equal(updatedCount, 1);
  assert.equal(propagated[0].backgroundColor, '#9a3412');
  assert.equal(propagated[0].borderRadius, 20);
});

test('Cross-studio Live Portal element and Canva Magic Resize preserve content cleanly', () => {
  const kit = PRESET_BRAND_KITS[0];
  const portal = createPortalElementForScene(INITIAL_SCENES[0], INITIAL_SCENES, kit, { x: 400, y: 300 });
  assert.ok(portal.portalRef);
  assert.equal(portal.portalRef?.sourceSceneId, INITIAL_SCENES[0].id);

  const storyFormat = MAGIC_RESIZE_FORMATS.find((f) => f.id === 'ig_story')!;
  const reflowed = reflowElementsToFormat([portal], storyFormat, kit);
  assert.equal(reflowed[0].type, 'frame');
  assert.equal(reflowed[0].width, 1080);
  assert.equal(reflowed[0].height, 1920);
  assert.equal(reflowed.length, 2);
});
