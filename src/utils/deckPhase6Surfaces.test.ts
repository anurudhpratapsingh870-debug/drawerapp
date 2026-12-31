import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

test('Phase 6: AI Director uses plain copy, preview-first Fix all, and platform shortcutLabel', () => {
  const src = read('src/components/deck/DeckAiDirectorDrawer.tsx');
  assert.ok(!src.includes('Preview Ghost Diff'));
  assert.ok(src.includes('Preview changes'));
  assert.ok(src.includes("shortcutLabel({ alt: true, key: 'j' })"));
  assert.ok(src.includes("runPrompt('tidy and fix contrast')"));
});

test('Phase 6: MotionCurveEditor is larger with 4 editable bezier inputs', () => {
  const src = read('src/components/deck/controls/MotionCurveEditor.tsx');
  assert.ok(src.includes('const size = 116;'));
  assert.ok(src.includes('Easing ${field.label}'));
});

test('Phase 6: Animate tab uses collapsible This page and Selected element sections', () => {
  const src = read('src/components/deck/DeckObjectInspector.tsx');
  assert.ok(src.includes('<InspectorSection title="This page" defaultOpen>'));
  assert.ok(src.includes('<InspectorSection title="Selected element" defaultOpen>'));
  assert.ok(!src.includes('Entrance (hover to preview)'));
});

test('Phase 6: Mobile sheet is non-modal (no scrim) with 3 snap heights', () => {
  const src = read('src/components/deck/DeckAssetsDrawer.tsx');
  assert.ok(!src.includes('fixed inset-0 bg-black/35 z-[75]'));
  assert.ok(src.includes('data-testid="deck-mobile-sheet-snap-btn"'));
  assert.ok(src.includes("mobileSheetSnap === 'compact'"));
  assert.ok(src.includes("mobileSheetSnap === 'tall'"));
});

test('Phase 6: Brand panel uses Applied badge, disabled Apply, ColorSwatchChip, and Add logo / Create kit labels', () => {
  const src = read('src/components/deck/DeckAssetsDrawer.tsx');
  assert.ok(src.includes('Applied'));
  assert.ok(src.includes('Add logo'));
  assert.ok(src.includes('aria-label="Create kit"'));
  assert.ok(src.includes('disabled={!newKitName.trim()}'));
});

test('Phase 6: Reusable blocks render in 2-col AssetCard grid with options menu', () => {
  const src = read('src/components/deck/DeckAssetsDrawer.tsx');
  assert.ok(src.includes('Options for ${b.name}'));
  assert.ok(src.includes('duplicateCustomDeckComponent'));
  assert.ok(src.includes('renameCustomDeckComponent'));
});
