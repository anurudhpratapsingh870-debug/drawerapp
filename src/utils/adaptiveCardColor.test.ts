import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAdaptiveSurface } from './adaptiveCardColor';

test('resolveAdaptiveSurface returns raw pastel fill with hairline border in light mode', () => {
  const res = resolveAdaptiveSurface('#d9f0dc', false);
  assert.equal(res.backgroundColor, '#d9f0dc');
  assert.equal(res.isDarkSurface, false);
  assert.match(res.borderColor, /color-mix\(in srgb, #d9f0dc 48%, #94a3b8\)/);
});

test('resolveAdaptiveSurface blends pastel fills into elevated dark surface in dark mode', () => {
  const res = resolveAdaptiveSurface('#d9f0dc', true);
  assert.equal(res.isDarkSurface, true);
  assert.match(res.backgroundColor, /color-mix\(in srgb, #d9f0dc 20%, var\(--velum-surface-elevated\)\)/);
  assert.match(res.borderColor, /color-mix\(in srgb, #d9f0dc 36%, var\(--velum-border-strong\)\)/);
});

test('resolveAdaptiveSurface honors emphasis and fallback color', () => {
  const light = resolveAdaptiveSurface('', false, { isEmphasized: true, lightFallback: '#f7f7f5' });
  assert.equal(light.backgroundColor, '#f7f7f5');
  assert.match(light.borderColor, /#334155/);

  const dark = resolveAdaptiveSurface('var(--block-mint)', true, { tintPct: 24, isEmphasized: true });
  assert.match(dark.backgroundColor, /24%/);
  assert.match(dark.borderColor, /var\(--velum-ink\)/);
});
