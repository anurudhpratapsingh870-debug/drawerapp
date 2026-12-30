import assert from 'node:assert/strict';
import test from 'node:test';
import { planAiDirectorTurn } from './deckAiDirector';
import { generateBulkSlidesFromTemplate, parseBulkCreateCsv } from './deckBulkCreate';
import { createBlankDeckState, createDeckCanvasElement } from './deckCanvas';

test('planAiDirectorTurn dark theme prompt produces WCAG auto-contrast dry-run without mutating source', () => {
  const deck = createBlankDeckState('Quarterly Review');
  const firstId = deck.slides[0].id;
  const origBg = deck.slides[0].backgroundColor;

  const plan = planAiDirectorTurn(deck, firstId, 'Switch all slides to dark midnight theme');
  assert.equal(deck.slides[0].backgroundColor, origBg);
  assert.ok(plan.commands.length >= 1);
  assert.ok(plan.changedSlides >= 1);
  assert.ok(plan.criticAfter.score >= 70, `Expected high score after dark theme switch, got ${plan.criticAfter.score}`);
});

test('planAiDirectorTurn critic auto-fix repairs low contrast text atomically', () => {
  const deck = createBlankDeckState('Contrast Test');
  const sl = deck.slides[0];
  sl.backgroundColor = '#ffffff';
  sl.elements = [
    createDeckCanvasElement('text', {
      x: 80,
      y: 80,
      width: 400,
      height: 80,
      text: 'Nearly invisible',
      fontSize: 22,
      color: '#efefef',
    }),
  ];

  const plan = planAiDirectorTurn(deck, sl.id, 'tidy and fix contrast');
  assert.ok(plan.criticBefore.score < 100);
  assert.ok(plan.criticAfter.score >= plan.criticBefore.score);
  const afterIssues = plan.criticAfter.issues.filter((i) => i.code === 'low-contrast');
  assert.equal(afterIssues.length, 0);
});

test('planAiDirectorTurn supports inserting KPI strip and bar chart commands', () => {
  const deck = createBlankDeckState('Charts & KPIs');
  const firstId = deck.slides[0].id;

  const kpiPlan = planAiDirectorTurn(deck, firstId, 'add kpi row');
  assert.ok(kpiPlan.commands.some((c) => c.type === 'diagram.create' && c.diagramId === 'kpi-row'));
  assert.ok((kpiPlan.previewState.slides[0].elements?.length || 0) >= 8);

  const chartPlan = planAiDirectorTurn(deck, firstId, 'add bar chart');
  assert.ok(chartPlan.commands.some((c) => c.type === 'chart.create'));
});

test('parseBulkCreateCsv and generateBulkSlidesFromTemplate handle quoted commas and replace tokens', () => {
  const csv = `City,Headline,Metric\n"Tokyo, JP",Launch Live,98%\nBerlin,"Pilot, growing",42%`;
  const parsed = parseBulkCreateCsv(csv);
  assert.equal(parsed.headers.length, 3);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].City, 'Tokyo, JP');

  const deck = createBlankDeckState('Bulk Template');
  const sl = deck.slides[0];
  sl.title = '{{City}} — {{Headline}}';
  sl.elements = [
    createDeckCanvasElement('text', {
      x: 60,
      y: 60,
      width: 400,
      height: 60,
      text: 'Result: {{Metric}}',
    }),
  ];

  const res = generateBulkSlidesFromTemplate(deck, sl.id, csv);
  assert.equal(res.createdCount, 2);
  assert.equal(res.state.slides[1].title, 'Tokyo, JP — Launch Live');
  assert.equal(res.state.slides[1].elements?.[0].text, 'Result: 98%');
  assert.equal(res.state.slides[2].title, 'Berlin — Pilot, growing');
});
