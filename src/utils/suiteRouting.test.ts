import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUrlForRoute,
  isProductLandingView,
  productViewToSubApp,
  resolveRouteFromLocation,
  subAppToProductView,
} from './suiteRouting';

test('resolves root path to Velum Suite home landing page', () => {
  const r = resolveRouteFromLocation('/', '', '');
  assert.deepEqual(r, { view: 'home', workspaceLens: 'all' });
});

test('resolves dedicated product landing paths to isolated product views', () => {
  assert.deepEqual(resolveRouteFromLocation('/sketch', '', ''), {
    view: 'product-sketch',
    workspaceLens: 'sketch',
    subApp: 'sketch',
  });
  assert.deepEqual(resolveRouteFromLocation('/workshop/', '', ''), {
    view: 'product-workshop',
    workspaceLens: 'workshop',
    subApp: 'workshop',
  });
  assert.deepEqual(resolveRouteFromLocation('/architect', '', ''), {
    view: 'product-architect',
    workspaceLens: 'architect',
    subApp: 'architect',
  });
});

test('resolves unified workspace path with optional product lens', () => {
  assert.deepEqual(resolveRouteFromLocation('/workspace', '', ''), {
    view: 'workspace',
    workspaceLens: 'all',
    subApp: undefined,
  });
  assert.deepEqual(resolveRouteFromLocation('/workspace', '?app=workshop', ''), {
    view: 'workspace',
    workspaceLens: 'workshop',
    subApp: 'workshop',
  });
  assert.deepEqual(resolveRouteFromLocation('/', '?view=workspace&app=architect', ''), {
    view: 'workspace',
    workspaceLens: 'architect',
    subApp: 'architect',
  });
});

test('preserves editor deep-links, share links, autostart, and offline hashes', () => {
  assert.deepEqual(resolveRouteFromLocation('/app/architect', '', ''), {
    view: 'editor',
    workspaceLens: 'architect',
    subApp: 'architect',
  });
  assert.equal(resolveRouteFromLocation('/', '?autostart=1', '').view, 'editor');
  assert.equal(resolveRouteFromLocation('/', '?share=abc123', '').view, 'editor');
  assert.equal(
    resolveRouteFromLocation('/', '', '#velum-board=eyJ0aXRsZSI6IlRlc3QifQ').view,
    'editor'
  );
  assert.deepEqual(resolveRouteFromLocation('/', '?app=sketch', ''), {
    view: 'editor',
    workspaceLens: 'sketch',
    subApp: 'sketch',
  });
});

test('round-trips clean URLs via buildUrlForRoute and helper mappers', () => {
  assert.equal(buildUrlForRoute('home'), '/');
  assert.equal(buildUrlForRoute('product-sketch'), '/sketch');
  assert.equal(buildUrlForRoute('product-workshop'), '/workshop');
  assert.equal(buildUrlForRoute('product-architect'), '/architect');
  assert.equal(buildUrlForRoute('workspace', { workspaceLens: 'all' }), '/workspace');
  assert.equal(buildUrlForRoute('workspace', { workspaceLens: 'sketch' }), '/workspace?app=sketch');
  assert.equal(buildUrlForRoute('editor', { subApp: 'architect' }), '/app/architect');

  assert.equal(isProductLandingView('product-sketch'), true);
  assert.equal(isProductLandingView('home'), false);
  assert.equal(productViewToSubApp('product-workshop'), 'workshop');
  assert.equal(subAppToProductView('architect'), 'product-architect');
});
