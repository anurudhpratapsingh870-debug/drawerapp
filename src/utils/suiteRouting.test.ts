import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUrlForRoute,
  isProductLandingView,
  productViewToSubApp,
  resolveRouteFromLocation,
  subAppToProductView,
} from './suiteRouting';

test('resolves root path to Calque Suite home landing page', () => {
  const r = resolveRouteFromLocation('/', '', '');
  assert.deepEqual(r, { view: 'home', workspaceLens: 'all' });
});

test('resolves dedicated product landing paths and Calque aliases to isolated product views', () => {
  assert.deepEqual(resolveRouteFromLocation('/sketch', '', ''), {
    view: 'product-sketch',
    workspaceLens: 'sketch',
    subApp: 'sketch',
  });
  assert.deepEqual(resolveRouteFromLocation('/trace', '', ''), {
    view: 'product-sketch',
    workspaceLens: 'sketch',
    subApp: 'sketch',
  });
  assert.deepEqual(resolveRouteFromLocation('/workshop/', '', ''), {
    view: 'product-workshop',
    workspaceLens: 'workshop',
    subApp: 'workshop',
  });
  assert.deepEqual(resolveRouteFromLocation('/huddle', '', ''), {
    view: 'product-workshop',
    workspaceLens: 'workshop',
    subApp: 'workshop',
  });
  assert.deepEqual(resolveRouteFromLocation('/architect', '', ''), {
    view: 'product-architect',
    workspaceLens: 'architect',
    subApp: 'architect',
  });
  assert.deepEqual(resolveRouteFromLocation('/schema', '', ''), {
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
  assert.deepEqual(resolveRouteFromLocation('/app/trace', '', ''), {
    view: 'editor',
    workspaceLens: 'sketch',
    subApp: 'sketch',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/huddle', '', ''), {
    view: 'editor',
    workspaceLens: 'workshop',
    subApp: 'workshop',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/schema', '', ''), {
    view: 'app-schema',
    workspaceLens: 'architect',
    subApp: 'architect',
    resourceId: 'files',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/schema/models', '', ''), {
    view: 'app-schema',
    workspaceLens: 'architect',
    subApp: 'architect',
    resourceId: 'models',
  });
  assert.deepEqual(resolveRouteFromLocation('/app/schema/ai-preset', '', ''), {
    view: 'app-schema',
    workspaceLens: 'architect',
    subApp: 'architect',
    resourceId: 'presets',
  });
  assert.equal(buildUrlForRoute('app-schema', { resourceId: 'files' }), '/app/schema');
  assert.equal(buildUrlForRoute('app-schema', { resourceId: 'styles' }), '/app/schema/styles');
  assert.deepEqual(resolveRouteFromLocation('/app/schema/files/scene_123/canvas', '', ''), {
    view: 'editor',
    workspaceLens: 'architect',
    subApp: 'architect',
    sceneId: 'scene_123',
    resourceId: 'scene_123',
    editorMode: 'canvas',
  });
  assert.equal(
    buildUrlForRoute('editor', { subApp: 'architect', sceneId: 'scene_123', editorMode: 'document' }),
    '/app/schema/files/scene_123/document'
  );
  assert.equal(resolveRouteFromLocation('/', '?autostart=1', '').view, 'editor');
  assert.deepEqual(resolveRouteFromLocation('/plan', '?autostart=1', ''), {
    view: 'editor',
    workspaceLens: 'plan',
    subApp: 'plan',
  });
  assert.deepEqual(resolveRouteFromLocation('/trace', '?autostart=1', ''), {
    view: 'editor',
    workspaceLens: 'sketch',
    subApp: 'sketch',
  });
  assert.deepEqual(resolveRouteFromLocation('/deck', '?autostart=1', ''), {
    view: 'editor',
    workspaceLens: 'deck',
    subApp: 'deck',
  });
  assert.equal(resolveRouteFromLocation('/', '?share=abc123', '').view, 'editor');
  assert.equal(
    resolveRouteFromLocation('/', '', '#calque-board=eyJ0aXRsZSI6IlRlc3QifQ').view,
    'editor'
  );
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

test('resolves intuitive route aliases and case-insensitive paths cleanly', () => {
  assert.deepEqual(resolveRouteFromLocation('/releases', '', ''), {
    view: 'roadmap',
    workspaceLens: 'all',
  });
  assert.deepEqual(resolveRouteFromLocation('/CHANGELOG/', '', ''), {
    view: 'roadmap',
    workspaceLens: 'all',
  });
  assert.deepEqual(resolveRouteFromLocation('/security', '', ''), {
    view: 'pricing',
    workspaceLens: 'all',
    hash: '#security',
  });
  assert.deepEqual(resolveRouteFromLocation('/dashboard', '', ''), {
    view: 'workspace',
    workspaceLens: 'all',
    subApp: undefined,
  });
  assert.deepEqual(resolveRouteFromLocation('/boards', '?app=architect', ''), {
    view: 'workspace',
    workspaceLens: 'architect',
    subApp: 'architect',
  });
  assert.deepEqual(resolveRouteFromLocation('/files', '', ''), {
    view: 'workspace',
    workspaceLens: 'all',
    subApp: undefined,
  });
  assert.deepEqual(resolveRouteFromLocation('/app', '', ''), {
    view: 'editor',
    workspaceLens: 'all',
    subApp: undefined,
  });
  assert.deepEqual(resolveRouteFromLocation('/home', '', ''), {
    view: 'home',
    workspaceLens: 'all',
  });
});

test('supports sceneId deep links and hash anchors in resolve and buildUrlForRoute', () => {
  assert.deepEqual(
    resolveRouteFromLocation('/app/architect', '?scene=scene_arch_01', ''),
    {
      view: 'editor',
      workspaceLens: 'architect',
      subApp: 'architect',
      sceneId: 'scene_arch_01',
    }
  );
  assert.equal(
    buildUrlForRoute('editor', { subApp: 'workshop', sceneId: 'scene_retro_9' }),
    '/app/workshop?scene=scene_retro_9'
  );
  assert.equal(
    buildUrlForRoute('pricing', { hash: '#security' }),
    '/pricing#security'
  );
  assert.equal(
    buildUrlForRoute('pricing', { hash: 'security' }),
    '/pricing#security'
  );
});

test('flags unknown routes with isFallback so the SPA canonicalizes cleanly to home', () => {
  assert.deepEqual(resolveRouteFromLocation('/does-not-exist/404', '', ''), {
    view: 'home',
    workspaceLens: 'all',
    isFallback: true,
  });
});

test('resolves and builds public deck-live audience and branded review-room routes', () => {
  assert.deepEqual(resolveRouteFromLocation('/deck-live/Live_Session_42/', '', ''), {
    view: 'deck-live',
    workspaceLens: 'deck',
    subApp: 'deck',
    resourceId: 'Live_Session_42',
  });
  assert.deepEqual(resolveRouteFromLocation('/room/q3_Exec_Room', '', ''), {
    view: 'review-room',
    workspaceLens: 'deck',
    subApp: 'deck',
    resourceId: 'q3_Exec_Room',
  });
  assert.equal(
    buildUrlForRoute('deck-live', { resourceId: 'live_abc123' }),
    '/deck-live/live_abc123'
  );
  assert.equal(
    buildUrlForRoute('review-room', { resourceId: 'room_q3_exec_review' }),
    '/room/room_q3_exec_review'
  );
});
