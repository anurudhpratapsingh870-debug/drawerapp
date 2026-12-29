import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterAtlasCommands,
  getSafeNodeImageUrl,
  hasExplicitCloudProviders,
  isCloudInfrastructureBoard,
  nodeHasSreMetadata,
  resolveInlineTitleCommit,
  shouldAutoExpandSreSection,
} from './atlasUiUtils.ts';

test('nodeHasSreMetadata detects empty vs populated service catalog fields', () => {
  assert.equal(nodeHasSreMetadata(null), false);
  assert.equal(nodeHasSreMetadata({ title: 'Customer Growth', healthStatus: 'healthy' }), false);
  assert.equal(nodeHasSreMetadata({ title: 'Billing API', serviceTier: 'Tier-1' }), true);
  assert.equal(nodeHasSreMetadata({ title: 'Payments', observedP99Ms: 42 }), true);
  assert.equal(nodeHasSreMetadata({ title: 'Auth', healthStatus: 'degraded' }), true);
  assert.equal(nodeHasSreMetadata({ title: 'Search', monthlyCostUsd: 0 }), true);
});

test('shouldAutoExpandSreSection opens in topology view or when SRE metadata exists', () => {
  assert.equal(shouldAutoExpandSreSection('mindmap', { title: 'Strategy' }), false);
  assert.equal(shouldAutoExpandSreSection('matrix', { title: 'Option A' }), false);
  assert.equal(shouldAutoExpandSreSection('topology', { title: 'New Node' }), true);
  assert.equal(shouldAutoExpandSreSection('mindmap', { title: 'API', slaMetric: 'p99: 40ms' }), true);
});

test('filterAtlasCommands matches label, group, description, and keywords case-insensitively', () => {
  const items = [
    { label: 'Topology', group: 'Views' as const, description: 'Microservice architecture', keywords: 'sre vpc' },
    { label: 'Matrix', group: 'Views' as const, description: 'Weighted decision scoring', keywords: 'rank' },
    { label: 'Zen mode', group: 'Modes' as const, description: 'Distraction-free focus', keywords: 'fullscreen' },
  ];
  assert.equal(filterAtlasCommands(items, '').length, 3);
  assert.deepEqual(
    filterAtlasCommands(items, 'sre').map((i) => i.label),
    ['Topology']
  );
  assert.deepEqual(
    filterAtlasCommands(items, 'RANK').map((i) => i.label),
    ['Matrix']
  );
  assert.deepEqual(
    filterAtlasCommands(items, 'modes').map((i) => i.label),
    ['Zen mode']
  );
  assert.equal(filterAtlasCommands(items, 'nonexistent').length, 0);
});

test('resolveInlineTitleCommit trims and skips empty or unchanged values', () => {
  assert.equal(resolveInlineTitleCommit('   ', 'Old'), null);
  assert.equal(resolveInlineTitleCommit('Old', 'Old'), null);
  assert.equal(resolveInlineTitleCommit('  Old  ', 'Old'), null);
  assert.equal(resolveInlineTitleCommit('  New Title  ', 'Old'), 'New Title');
});

test('isCloudInfrastructureBoard and hasExplicitCloudProviders separate strategy maps from SRE catalogs', () => {
  const strategyNodes = [
    { title: 'Q4 Strategy', tags: ['roadmap', 'growth'] },
    { title: 'Exhibition', tags: ['marketing'] },
  ];
  assert.equal(isCloudInfrastructureBoard({ title: 'Q4 Strategy', nodes: strategyNodes }), false);
  assert.equal(hasExplicitCloudProviders(strategyNodes), false);

  const cloudNodes = [
    { title: 'Billing API', cloudProvider: 'aws' as const, serviceTier: 'Tier-1' as const },
  ];
  assert.equal(isCloudInfrastructureBoard({ title: 'Core Services', nodes: cloudNodes }), true);
  assert.equal(hasExplicitCloudProviders(cloudNodes), true);

  assert.equal(
    isCloudInfrastructureBoard({ title: 'Microservice Topology', nodes: strategyNodes }),
    true
  );
  assert.equal(hasExplicitCloudProviders(strategyNodes), false);
});

test('getSafeNodeImageUrl allows http(s) and raster data URIs while blocking unsafe schemes', () => {
  assert.equal(getSafeNodeImageUrl({ imageUrl: 'https://example.com/a.png' }), 'https://example.com/a.png');
  assert.equal(getSafeNodeImageUrl({ imageUrl: 'data:image/png;base64,abc123' }), 'data:image/png;base64,abc123');
  assert.equal(getSafeNodeImageUrl({ imageUrl: 'javascript:alert(1)' }), null);
  assert.equal(getSafeNodeImageUrl({ imageUrl: 'data:image/svg+xml;base64,abc' }), null);
});
