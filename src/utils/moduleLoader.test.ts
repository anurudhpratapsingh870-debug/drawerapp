import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROUTE_PREFETCHERS,
  canPrefetch,
  lazyWithRetry,
  prefetchModule,
} from './moduleLoader';
import { analyzeDiagramTopologyAsync } from './topologyWorkerClient';
import { importInfraFileToDslAsync } from './parserWorkerClient';
import { createExcalidrawElement } from './excalidrawEngine';

test('moduleLoader exposes prefetchers for all core workspace routes and studios', () => {
  const expected = [
    'app-home',
    'app-ai',
    'app-files',
    'app-projects',
    'app-templates',
    'app-library',
    'app-styles',
    'app-integrations',
    'app-settings',
    'studio-plan',
    'studio-frame',
    'studio-flow',
    'studio-atlas',
    'studio-deck',
    'studio-whiteboard',
    'shell-schema',
    'shell-sketch',
    'shell-workshop',
    'command-palette',
  ];
  for (const key of expected) {
    assert.equal(typeof ROUTE_PREFETCHERS[key], 'function', `Missing prefetcher: ${key}`);
  }
});

test('moduleLoader safely guards prefetching in non-browser runtimes and returns a lazy component', () => {
  assert.equal(canPrefetch(), false);
  let calls = 0;
  prefetchModule('test-unit-key', async () => {
    calls += 1;
  });
  assert.equal(calls, 0);
  const comp = lazyWithRetry(async () => ({ default: () => null }));
  assert.ok(comp && typeof comp === 'object');
});

test('analyzeDiagramTopologyAsync handles small and large graphs cleanly without Worker runtime', async () => {
  const nodes = Array.from({ length: 45 }, (_, idx) =>
    createExcalidrawElement({
      id: `n_${idx}`,
      type: 'rectangle',
      x: idx * 20,
      y: 0,
      width: 120,
      height: 60,
      text: `Service ${idx}`,
    })
  );
  const res = await analyzeDiagramTopologyAsync(nodes);
  assert.equal(res.nodeCount, 45);
  assert.equal(res.edgeCount, 0);
  assert.ok(Array.isArray(res.findings));
});

test('importInfraFileToDslAsync parses SQL DDL cleanly with transparent fallback', async () => {
  const sql = `
    CREATE TABLE users (id UUID PRIMARY KEY, email VARCHAR(255) NOT NULL);
    CREATE TABLE orders (id UUID PRIMARY KEY, user_id UUID REFERENCES users(id));
  `;
  const parsed = await importInfraFileToDslAsync('schema.sql', sql);
  assert.equal(parsed.format, 'sql-ddl');
  assert.equal(parsed.nodeCount, 2);
  assert.equal(parsed.connectionCount, 1);
  assert.ok(parsed.dslCode.toLowerCase().includes('users'));
  assert.ok(parsed.dslCode.toLowerCase().includes('orders'));
});
