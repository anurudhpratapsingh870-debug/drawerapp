import test from 'node:test';
import assert from 'node:assert/strict';
import { getThemeColorMeta, resolveInitialTheme } from './themePreference';

test('resolveInitialTheme honors explicit saved light preference even when OS is dark', () => {
  assert.deepEqual(resolveInitialTheme('light', true), {
    theme: 'light',
    isExplicitOverride: true,
  });
});

test('resolveInitialTheme honors explicit saved dark preference even when OS is light', () => {
  assert.deepEqual(resolveInitialTheme('dark', false), {
    theme: 'dark',
    isExplicitOverride: true,
  });
});

test('resolveInitialTheme follows OS dark preference when no preference is saved', () => {
  assert.deepEqual(resolveInitialTheme(null, true), {
    theme: 'dark',
    isExplicitOverride: false,
  });
});

test('resolveInitialTheme follows OS light preference when saved value is invalid', () => {
  assert.deepEqual(resolveInitialTheme('invalid', false), {
    theme: 'light',
    isExplicitOverride: false,
  });
});

test('getThemeColorMeta returns matching canvas chrome colors', () => {
  assert.equal(getThemeColorMeta('dark'), '#0b0b0d');
  assert.equal(getThemeColorMeta('light'), '#f6f7f9');
});
