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

test('Honesty audit: Visual Critic auto-fix never lowers slide critic score', async () => {
  const { createEditorialShowcaseDeckState } = await import('./deckCanvas');
  const { planAiDirectorTurn } = await import('./deckAiDirector');
  const state = createEditorialShowcaseDeckState();
  const plan = planAiDirectorTurn(state, state.slides[0].id, 'tidy and fix contrast');
  assert.ok(
    plan.criticAfter.score >= plan.criticBefore.score,
    `Expected score >= ${plan.criticBefore.score}, got ${plan.criticAfter.score}`
  );
});

test('Honesty audit: context bar hides Position when empty, overflows cleanly, and deck-workbench uses timing tokens', () => {
  const tb = read('src/components/deck/DeckCanvaToolbar.tsx');
  assert.ok(tb.includes('const compactBar = barWidth < 820;'));
  assert.ok(!/!selectedElement[\s\S]{0,1200}openPosition/.test(tb.slice(tb.indexOf('!selectedElement'), tb.indexOf('ELEMENT SELECTED'))));
  const wb = read('src/components/deck/deck-workbench.css');
  assert.equal(/1[245]0ms cubic-bezier/.test(wb), false, 'Expected zero legacy raw ms cubic-bezier rules');
  const empty = read('src/components/ui/EmptyState.tsx');
  assert.equal(empty.includes('h-11 w-11 items-center justify-center rounded-[12px]'), false);
});
