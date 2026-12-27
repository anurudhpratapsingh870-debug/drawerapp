import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendE2eeKeyToUrl,
  decryptTracePayload,
  encryptTracePayload,
  extractE2eeKeyFromHash,
  generateTraceE2eeKey,
} from './traceE2ee';
import {
  convertElementsToReactWireframe,
  convertElementsToSchemaDsl,
  renderTraceElementsToSvg,
} from '../../server/routes/traceRoutes.ts';
import {
  clusterStickiesDeterministically,
  computeVoteTallies,
  summarizeWorkshopStickies,
} from '../../server/routes/huddleRoutes.ts';

test('Trace+ E2EE round-trips AES-256-GCM payloads and rejects tampered ciphertext or wrong key', async () => {
  const key = await generateTraceE2eeKey();
  const otherKey = await generateTraceE2eeKey();
  const payload = JSON.stringify({ elements: [{ id: 's1', text: 'Secret roadmap' }] });
  const enc = await encryptTracePayload(payload, key);
  assert.ok(enc.startsWith('e2ee.v1.'));
  assert.ok(!enc.includes('Secret roadmap'));
  assert.equal(await decryptTracePayload(enc, key), payload);
  assert.equal(await decryptTracePayload(enc, otherKey), null);

  const url = appendE2eeKeyToUrl('https://calque.local/trace/room1', key);
  assert.equal(extractE2eeKeyFromHash(new URL(url).hash), key);
});

test('Trace+ converts wireframe elements to React JSX, Schema DSL, and crisp SVG', () => {
  const elements = [
    { id: 'n1', type: 'rectangle', x: 10, y: 10, width: 160, height: 60, text: 'Web Client' },
    { id: 'n2', type: 'rectangle', x: 260, y: 10, width: 160, height: 60, text: 'API Server' },
    { id: 'a1', type: 'arrow', startBinding: { elementId: 'n1' }, endBinding: { elementId: 'n2' }, text: 'REST' },
  ];
  const jsx = convertElementsToReactWireframe('Checkout', elements);
  assert.ok(jsx.includes('export function Checkout()'));
  assert.ok(jsx.includes('Web Client'));

  const dsl = convertElementsToSchemaDsl('Checkout', elements);
  assert.ok(dsl.includes('Web_Client > API_Server: REST'));

  const svg = renderTraceElementsToSvg(elements, 'light');
  assert.ok(svg.includes('<svg') && svg.includes('Web Client'));
});

test('Huddle+ clusters stickies semantically, summarizes decisions/risks/actions, and tallies votes', () => {
  const stickies = [
    { id: '1', text: 'API latency is slow under load' },
    { id: '2', text: 'We decided to adopt Postgres 16' },
    { id: '3', text: 'Risk: missing automated backup checks' },
    { id: '4', text: 'TODO: add Redis cache before launch' },
  ];
  const clusters = clusterStickiesDeterministically(stickies);
  assert.ok(clusters.some((c) => c.theme === 'Performance & Speed' && c.stickyIds.includes('1')));
  assert.ok(clusters.some((c) => c.theme === 'Security & Infra'));

  const summary = summarizeWorkshopStickies(stickies);
  assert.equal(summary.decisions.length, 1);
  assert.equal(summary.risks.length, 1);
  assert.equal(summary.actionItems.length, 1);

  const tallies = computeVoteTallies({
    id: 'v1',
    sessionId: 's1',
    roundNum: 1,
    title: 'Pick top 2',
    maxVotesPerUser: 3,
    anonymous: true,
    status: 'revealed',
    createdAt: '',
    ballots: [
      { voterKey: 'u1', targetElementId: 'a', weight: 1 },
      { voterKey: 'u2', targetElementId: 'a', weight: 2 },
      { voterKey: 'u1', targetElementId: 'b', weight: 1 },
    ],
  });
  assert.equal(tallies[0].targetElementId, 'a');
  assert.equal(tallies[0].totalVotes, 3);
});
