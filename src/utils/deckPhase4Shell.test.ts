import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

test('Phase 4: top bar centers mode tabs with 1fr auto 1fr at lg breakpoint and above', () => {
  const tb = read('src/components/ui/StudioTopBar.tsx');
  assert.ok(tb.includes('lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]'));
});

test('Phase 4: Deck mode tabs show raised pill without redundant bottom underline', () => {
  const css = read('src/styles/suite.css');
  assert.ok(css.includes('.deck-studio-precision .suite-modes [data-slot="tabs-indicator"]::after'));
  assert.ok(css.includes('content: none;'));
});

test('Phase 4: Deck shows visible Saved/Saving/Offline text next to title without aria-live collision', () => {
  const sync = read('src/components/ui/StudioSyncIndicator.tsx');
  assert.ok(sync.includes('role="status"'));
  assert.ok(!sync.includes('aria-live='));
  assert.ok(sync.includes('showLabel'));
  const app = read('src/components/deck/DeckStudioApp.tsx');
  assert.ok(app.includes('showLabel={!compactHeader}'));
});

test('Phase 4: selected filmstrip thumbnail uses single outline (no double nested ring)', () => {
  const wb = read('src/components/deck/deck-workbench.css');
  assert.ok(
    /deck-filmstrip-slide\[aria-current="true"\]\s*\{\s*border-color:\s*transparent;\s*box-shadow:\s*none;/.test(wb)
  );
});

test('Phase 4: Elements chip uses accent-soft/accent-text and consistent SectionHeader', () => {
  const drawer = read('src/components/deck/DeckAssetsDrawer.tsx');
  assert.ok(drawer.includes("bg-[var(--accent-soft,var(--velum-accent-brand-soft))] text-[var(--accent-text,var(--velum-accent-brand))]"));
  assert.ok(drawer.includes('<SectionHeader'));
});

test('Phase 4: PillScrollStrip uses scroll-snap and arrow clearance', () => {
  const strip = read('src/components/deck/controls/PillScrollStrip.tsx');
  assert.ok(strip.includes('snap-x snap-proximity'));
});
