import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertElementsToSchemaDsl,
  renderTraceElementsToSvg,
} from '../../server/routes/traceRoutes.ts';
import {
  clusterStickiesDeterministically,
  summarizeWorkshopStickies,
} from '../../server/routes/huddleRoutes.ts';
import { saveMediaObject } from '../../server/services/mediaStore.ts';
import os from 'node:os';
import fs from 'node:fs/promises';
import path from 'node:path';

test('Trace SVG export blocks attribute XSS, renders arrows/diamonds/text, and computes dynamic viewBox', () => {
  const svg = renderTraceElementsToSvg([
    { id: 'n1', type: 'rectangle', x: 20, y: 20, width: 160, height: 60, text: '<script>alert(1)</script>', backgroundColor: '"><script>', strokeColor: 'red" onload="x' },
    { id: 'n2', type: 'diamond', x: 1600, y: 800, width: 140, height: 100, text: 'Valid?' },
    { id: 'e1', type: 'arrow', x: 180, y: 50, width: 1420, height: 750, startBinding: { elementId: 'n1' }, endBinding: { elementId: 'n2' } },
    { id: 't1', type: 'text', x: 20, y: 0, text: 'Flow Title', fontSize: 18 },
  ]);
  assert.doesNotMatch(svg, /<script/i);
  assert.doesNotMatch(svg, /onload=/i);
  assert.match(svg, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(svg, /<polygon /);
  assert.match(svg, /<line /);
  assert.match(svg, /<text /);
  assert.match(svg, /viewBox="-28 -48 /);
});

test('Trace -> Schema DSL deduplicates colliding labels and infers cylinder/diamond shapes', () => {
  const dsl = convertElementsToSchemaDsl('Orders', [
    { id: 'a', type: 'rectangle', text: 'API Service' },
    { id: 'b', type: 'rectangle', text: 'API Service' },
    { id: 'c', type: 'rectangle', shapeVariant: 'cylinder', text: 'Orders Postgres DB' },
    { id: 'd', type: 'diamond', text: 'Fraud Valid?' },
    { id: 'e1', type: 'arrow', text: 'SQL', startBinding: { elementId: 'a' }, endBinding: { elementId: 'c' } },
  ]);
  assert.match(dsl, /API_Service \[label: "API Service"/);
  assert.match(dsl, /API_Service_2 \[label: "API Service"/);
  assert.match(dsl, /shape: cylinder/);
  assert.match(dsl, /shape: diamond/);
  assert.match(dsl, /API_Service > Orders_Postgres_DB: SQL/);
});

test('Huddle cluster & summarize produce structured themes, decisions, risks, and action items', () => {
  const stickies = [
    { id: 's1', text: 'Agreed to ship mobile dark mode this sprint' },
    { id: 's2', text: 'Risk: onboarding latency spikes on cold start' },
    { id: 's3', text: 'Todo: add automated SVG export regression check' },
  ];
  const clusters = clusterStickiesDeterministically(stickies);
  assert.ok(clusters.length >= 2);
  assert.ok(clusters.every((c) => typeof c.theme === 'string' && Array.isArray(c.stickyIds)));

  const summary = summarizeWorkshopStickies(stickies);
  assert.equal(summary.decisions.length, 1);
  assert.equal(summary.risks.length, 1);
  assert.equal(summary.actionItems.length, 1);
});

test('mediaStore rejects disguised HTML/script payloads failing PNG/JPEG/PDF magic-byte checks', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'calque-media-test-'));
  try {
    const fakePng = await saveMediaObject(tmpDir, {
      mimeType: 'image/png',
      base64: Buffer.from('<html>not a png</html>').toString('base64'),
    });
    assert.equal(fakePng.ok, false);

    const fakePdf = await saveMediaObject(tmpDir, {
      mimeType: 'application/pdf',
      base64: Buffer.from('not a pdf').toString('base64'),
    });
    assert.equal(fakePdf.ok, false);

    const xssSvg = await saveMediaObject(tmpDir, {
      mimeType: 'image/svg+xml',
      base64: Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64'),
    });
    assert.equal(xssSvg.ok, false);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
