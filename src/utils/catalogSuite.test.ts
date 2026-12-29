import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUrlForRoute,
  isProductLandingView,
  normalizeAppAlias,
  productViewToSubApp,
  resolveRouteFromLocation,
  subAppToProductView,
} from './suiteRouting.ts';
import {
  CATALOG_SUB_APP_ORDER,
  CORE_SUB_APP_ORDER,
  SUB_APP_DEFINITIONS,
  SUB_APP_ORDER,
  resolveSceneSubApp,
} from './subAppEngine.ts';
import {
  CATALOG_APP_SPECS,
  CatalogAppId,
  createCatalogStarterElements,
} from '../data/catalogAppSpecs.ts';

test('8-app registry defines all 3 core + 5 catalog studios', () => {
  assert.equal(SUB_APP_ORDER.length, 8);
  assert.deepEqual(CORE_SUB_APP_ORDER, ['sketch', 'workshop', 'architect']);
  assert.deepEqual(CATALOG_SUB_APP_ORDER, ['plan', 'frame', 'flow', 'atlas', 'deck']);

  for (const appId of SUB_APP_ORDER) {
    const def = SUB_APP_DEFINITIONS[appId];
    assert.ok(def, `Missing definition for ${appId}`);
    assert.equal(def.id, appId);
    assert.ok(def.fullName.startsWith('Calque '), `Expected Calque prefix on ${def.fullName}`);
  }
});

test('suiteRouting resolves and builds routes for all 8 landing pages and editor routes', () => {
  const cases: Array<{ path: string; expectedApp: string; expectedView: string }> = [
    { path: '/trace', expectedApp: 'sketch', expectedView: 'product-sketch' },
    { path: '/sketch', expectedApp: 'sketch', expectedView: 'product-sketch' },
    { path: '/huddle', expectedApp: 'workshop', expectedView: 'product-workshop' },
    { path: '/workshop', expectedApp: 'workshop', expectedView: 'product-workshop' },
    { path: '/schema', expectedApp: 'architect', expectedView: 'product-architect' },
    { path: '/architect', expectedApp: 'architect', expectedView: 'product-architect' },
    { path: '/plan', expectedApp: 'plan', expectedView: 'product-plan' },
    { path: '/frame', expectedApp: 'frame', expectedView: 'product-frame' },
    { path: '/flow', expectedApp: 'flow', expectedView: 'product-flow' },
    { path: '/atlas', expectedApp: 'atlas', expectedView: 'product-atlas' },
    { path: '/deck', expectedApp: 'deck', expectedView: 'product-deck' },
  ];

  for (const c of cases) {
    const resolved = resolveRouteFromLocation(c.path, '', '');
    assert.equal(resolved.view, c.expectedView);
    assert.equal(resolved.subApp, c.expectedApp);
    assert.equal(isProductLandingView(resolved.view), true);
    assert.equal(productViewToSubApp(resolved.view), c.expectedApp);
  }

  for (const appId of SUB_APP_ORDER) {
    const view = subAppToProductView(appId);
    assert.equal(productViewToSubApp(view), appId);
    const editorRoute = resolveRouteFromLocation(`/app/${appId}`, '', '');
    assert.equal(editorRoute.view, appId === 'deck' ? 'app-deck' : 'editor');
    assert.equal(editorRoute.subApp, appId);
    assert.equal(buildUrlForRoute('editor', { subApp: appId }), `/app/${appId}`);
  }

  const deckFileRoute = resolveRouteFromLocation('/app/deck/files/deck_test', '', '');
  assert.equal(deckFileRoute.view, 'editor');
  assert.equal(deckFileRoute.subApp, 'deck');
  assert.equal(deckFileRoute.sceneId, 'deck_test');

  assert.equal(normalizeAppAlias('Trace'), 'sketch');
  assert.equal(normalizeAppAlias('Plan'), 'plan');
  assert.equal(normalizeAppAlias('Deck'), 'deck');
});

test('resolveSceneSubApp respects explicit appType and tag inference for all 8 apps', () => {
  for (const appId of SUB_APP_ORDER) {
    const resolved = resolveSceneSubApp({
      appType: appId,
      elements: [],
      tags: [],
      appState: {} as never,
    });
    assert.equal(resolved, appId);
  }

  assert.equal(
    resolveSceneSubApp({ tags: ['Q3 Roadmap'], elements: [], appState: {} as never }),
    'plan'
  );
  assert.equal(
    resolveSceneSubApp({ tags: ['BPMN'], elements: [], appState: {} as never }),
    'flow'
  );
  assert.equal(
    resolveSceneSubApp({ tags: ['Mind Map'], elements: [], appState: {} as never }),
    'atlas'
  );
});

test('catalogAppSpecs generates valid non-empty starter boards for all 5 catalog apps', () => {
  const catalogIds: CatalogAppId[] = ['plan', 'frame', 'flow', 'atlas', 'deck'];
  for (const id of catalogIds) {
    const spec = CATALOG_APP_SPECS[id];
    assert.ok(spec.navbarModes.length >= 3, `${id} should define >= 3 navbar modes`);
    assert.equal(spec.workflowSteps.length, 4, `${id} should define 4 workflow steps`);
    assert.equal(spec.templates.length, 4, `${id} should define 4 templates`);

    const elements = createCatalogStarterElements(id);
    assert.ok(elements.length >= 5, `${id} starter board should contain >= 5 elements`);
    for (const el of elements) {
      assert.ok(el.id && typeof el.x === 'number' && typeof el.y === 'number');
    }
  }
});
