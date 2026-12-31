import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync('src/index.css', 'utf8');
const wb = fs.readFileSync('src/components/deck/deck-workbench.css', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('Phase 2: index.html sets data-theme before first paint', () => {
  assert.ok(html.includes("setAttribute('data-theme', isDark ? 'dark' : 'light')"));
});

test('Phase 2: all foundation CSS tokens defined in src/index.css light & dark', () => {
  const required = [
    '--bg-panel', '--bg-subtle', '--bg-field', '--bg-stage', '--bg-raised',
    '--text-1', '--text-2', '--text-3', '--line', '--line-control',
    '--accent', '--accent-soft', '--accent-text', '--on-accent',
    '--danger', '--warning', '--swatch-ring',
    '--font-ui', '--text-xs', '--text-sm', '--text-md', '--text-lg',
    '--s-1', '--s-2', '--s-3', '--s-4', '--s-6', '--s-8',
    '--r-sm', '--r-md', '--r-lg', '--r-full',
    '--control-sm', '--control-md', '--control-touch',
    '--shadow-pop', '--ease-out', '--t-fast', '--t-med', '--t-slow',
    '--z-canvas-ui', '--z-panel', '--z-popover', '--z-modal', '--z-toast',
  ];
  for (const tok of required) {
    assert.ok(css.includes(`${tok}:`), `Missing token ${tok} in src/index.css`);
  }
  assert.ok(css.includes('--velum-canvas: #0e1116;'), 'Dark stage must differ clearly from panel #161920');
  assert.ok(css.includes('--velum-surface: #161920;'));
});

test('Phase 2: deck-workbench.css defines coarse pointer 44px touch targets and swatch ring utility', () => {
  assert.ok(wb.includes('.deck-workbench .swatch'));
  assert.ok(wb.includes('@media (pointer: coarse)'));
  assert.ok(wb.includes('min-height: var(--control-touch)'));
});

test('Phase 2: prefers-reduced-motion preserved in src/index.css', () => {
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(css.includes('animation-duration: 0.01ms !important'));
});
