import assert from 'node:assert/strict';
import test from 'node:test';
import { createBlankDeckState, createDeckCanvasElement } from './deckCanvas';
import {
  DECK_THEME_TOKENS_LIBRARY,
  applyThemeTokensToDeck,
  resolveChartSeriesForSurface,
} from './deckTokens';

test('DECK_THEME_TOKENS_LIBRARY covers both light and dark modes with chart series', () => {
  assert.ok(DECK_THEME_TOKENS_LIBRARY.length >= 10);
  const darkTokens = DECK_THEME_TOKENS_LIBRARY.filter((t) => t.mode === 'dark');
  const lightTokens = DECK_THEME_TOKENS_LIBRARY.filter((t) => t.mode === 'light');
  assert.ok(darkTokens.length >= 2);
  assert.ok(lightTokens.length >= 6);
  for (const tk of DECK_THEME_TOKENS_LIBRARY) {
    assert.ok(tk.chartSeries.length === 4);
    assert.ok(tk.radiusScale.lg > tk.radiusScale.md);
  }
});

test('applyThemeTokensToDeck re-skins text, shapes, links, and charts non-destructively', () => {
  const base = createBlankDeckState('Token Deck');
  const chart = createDeckCanvasElement('chart', { x: 200, y: 200, width: 400, height: 240 });
  base.slides[0].elements!.push(chart);

  const dark = DECK_THEME_TOKENS_LIBRARY.find((t) => t.id === 'midnight-cobalt')!;
  const darkState = applyThemeTokensToDeck(base, dark);
  assert.equal(darkState.slides[0].surface, 'ink');
  assert.equal(darkState.slides[0].backgroundColor, dark.bg);
  assert.equal(darkState.slides[0].elements![0].color, dark.ink);
  const darkChart = darkState.slides[0].elements!.find((e) => e.kind === 'chart')!;
  assert.equal(darkChart.fill, 'rgba(255,255,255,0.06)');
  assert.equal(darkChart.chartData!.seriesColors![0], '#e2e8f0');

  const light = DECK_THEME_TOKENS_LIBRARY.find((t) => t.id === 'nordic-sage')!;
  const lightState = applyThemeTokensToDeck(darkState, light);
  assert.equal(lightState.slides[0].surface, 'paper');
  const lightChart = lightState.slides[0].elements!.find((e) => e.kind === 'chart')!;
  assert.equal(lightChart.fill, '#ffffff');
});

test('resolveChartSeriesForSurface inverts dark bars and lifts dark cobalt on dark slides', () => {
  const inverted = resolveChartSeriesForSurface(['#181a1f', '#3b4be0', '#38bdf8'], true);
  assert.equal(inverted[0], '#e2e8f0');
  assert.equal(inverted[1], '#8090ff');
  assert.equal(inverted[2], '#38bdf8');
});
