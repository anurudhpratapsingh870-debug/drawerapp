import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ATELIER_PASTEL_SWATCHES,
  ATELIER_STATUS_ORDER,
  buildHuddleShowcaseObjects,
  createAtelierDetailInspector,
  createAtelierDocCard,
  createAtelierLinkCard,
  createAtelierMetricChartCard,
  createAtelierRoadmapMatrix,
  createAtelierTaskCard,
  cycleAtelierTaskStatus,
  sanitizeExternalUrl,
} from './atelierObjectTypes.ts';

const readRepoFile = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('Calque Atelier factories produce valid typed schemas for all 6 rich canvas objects', () => {
  const task = createAtelierTaskCard({ title: 'Ship Atelier', status: 'todo' });
  const doc = createAtelierDocCard({ title: 'Spec Doc' });
  const chart = createAtelierMetricChartCard({ title: 'Velocity' });
  const link = createAtelierLinkCard({ title: 'Type Scale', url: 'https://fonts.google.com' });
  const matrix = createAtelierRoadmapMatrix({ title: 'Q1' });
  const inspector = createAtelierDetailInspector({ title: 'Product Revamp' });

  assert.equal(task.data.kind, 'task-card');
  assert.equal(doc.data.kind, 'doc-card');
  assert.equal(chart.data.kind, 'metric-chart-card');
  assert.equal(link.data.kind, 'link-card');
  assert.equal(matrix.data.kind, 'roadmap-matrix');
  assert.equal(inspector.data.kind, 'detail-inspector');
  assert.equal(ATELIER_PASTEL_SWATCHES.length, 8);
  assert.equal(ATELIER_STATUS_ORDER.length, 5);
});

test('cycleAtelierTaskStatus walks all 5 statuses and wraps cleanly', () => {
  assert.equal(cycleAtelierTaskStatus('todo'), 'in_progress');
  assert.equal(cycleAtelierTaskStatus('in_progress'), 'review');
  assert.equal(cycleAtelierTaskStatus('review'), 'blocked');
  assert.equal(cycleAtelierTaskStatus('blocked'), 'done');
  assert.equal(cycleAtelierTaskStatus('done'), 'todo');
});

test('sanitizeExternalUrl accepts http/https and rejects javascript/data protocols', () => {
  assert.equal(sanitizeExternalUrl('https://calque.app/docs'), 'https://calque.app/docs');
  assert.equal(sanitizeExternalUrl('http://localhost:3099'), 'http://localhost:3099/');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,boom'), null);
});

test('buildHuddleShowcaseObjects marks all sample objects as template previews (zero fake live data)', () => {
  const objs = buildHuddleShowcaseObjects();
  assert.ok(objs.length >= 6);
  for (const obj of objs) {
    assert.equal(obj.data.isTemplatePreview, true, `${obj.id} must be marked isTemplatePreview`);
  }
});

test('Atelier components enforce zero hardcoded hex colors, zero raw <select>, and >=11px typography floor', () => {
  const files = [
    'src/components/canvas-objects/AtelierObjectCards.tsx',
    'src/components/canvas-objects/TactileToolIcons.tsx',
    'src/components/canvas-objects/SelectionContextBar.tsx',
    'src/components/canvas-objects/CanvasAiPopover.tsx',
    'src/utils/atelierObjectTypes.ts',
  ];
  for (const rel of files) {
    const src = readRepoFile(rel);
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, `${rel} must not contain hardcoded hex colors`);
    assert.doesNotMatch(src, /<select\b/, `${rel} must not use raw <select>`);
    assert.doesNotMatch(src, /text-\[(?:[0-9]|10)(?:\.\d+)?px\]/, `${rel} must honor the >=11px pill / 12px floor`);
  }
});

test('calque-atelier.css declares Gallery Mist, Studio Linen, Obsidian, Graphite, Drafting Cobalt, and reduced motion', () => {
  const css = readRepoFile('src/styles/calque-atelier.css');
  for (const token of ['#f3f4f6', '#f5f3ee', '#0d0e12', '#141518', '#1e56d9', '--at-r-sm: 6px', '--at-r-md: 10px', '--at-r-lg: 12px', 'prefers-reduced-motion: reduce']) {
    assert.ok(css.includes(token), `calque-atelier.css must define ${token}`);
  }
});
