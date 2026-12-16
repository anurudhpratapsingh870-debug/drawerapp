import { SubAppId } from '../types/excalidraw';

export type SuiteAppView =
  | 'home'
  | 'product-sketch'
  | 'product-workshop'
  | 'product-architect'
  | 'product-plan'
  | 'product-frame'
  | 'product-flow'
  | 'product-atlas'
  | 'product-deck'
  | 'pricing'
  | 'roadmap'
  | 'workspace'
  | 'editor'
  | 'deck-live'
  | 'review-room'
  | 'embed';

export type WorkspaceProductLens = 'all' | SubAppId;

export interface ResolvedSuiteRoute {
  view: SuiteAppView;
  workspaceLens: WorkspaceProductLens;
  subApp?: SubAppId;
  sceneId?: string;
  resourceId?: string;
  hash?: string;
  isFallback?: boolean;
}

const VALID_SUB_APPS: readonly SubAppId[] = [
  'sketch',
  'workshop',
  'architect',
  'plan',
  'frame',
  'flow',
  'atlas',
  'deck',
];

export function isValidSubApp(value: string | null | undefined): value is SubAppId {
  return typeof value === 'string' && (VALID_SUB_APPS as readonly string[]).includes(value);
}

export function normalizeAppAlias(value: string | null | undefined): SubAppId | undefined {
  if (!value) return undefined;
  const lower = value.toLowerCase();
  if (lower === 'trace' || lower === 'sketch') return 'sketch';
  if (lower === 'huddle' || lower === 'workshop') return 'workshop';
  if (lower === 'schema' || lower === 'architect') return 'architect';
  if (lower === 'plan') return 'plan';
  if (lower === 'frame') return 'frame';
  if (lower === 'flow') return 'flow';
  if (lower === 'atlas') return 'atlas';
  if (lower === 'deck') return 'deck';
  return undefined;
}

export function productViewToSubApp(view: SuiteAppView): SubAppId | null {
  switch (view) {
    case 'product-sketch':
      return 'sketch';
    case 'product-workshop':
      return 'workshop';
    case 'product-architect':
      return 'architect';
    case 'product-plan':
      return 'plan';
    case 'product-frame':
      return 'frame';
    case 'product-flow':
      return 'flow';
    case 'product-atlas':
      return 'atlas';
    case 'product-deck':
      return 'deck';
    default:
      return null;
  }
}

export function subAppToProductView(app: SubAppId): SuiteAppView {
  switch (app) {
    case 'sketch':
      return 'product-sketch';
    case 'workshop':
      return 'product-workshop';
    case 'architect':
      return 'product-architect';
    case 'plan':
      return 'product-plan';
    case 'frame':
      return 'product-frame';
    case 'flow':
      return 'product-flow';
    case 'atlas':
      return 'product-atlas';
    case 'deck':
      return 'product-deck';
  }
}

export function isProductLandingView(view: SuiteAppView): boolean {
  return productViewToSubApp(view) !== null;
}

export function resolveRouteFromLocation(
  pathname: string,
  search: string,
  hash: string,
  offlineHashPrefix = '#calque-board='
): ResolvedSuiteRoute {
  const cleanPath = ((pathname || '/').replace(/\/+$/, '') || '/').toLowerCase();
  const params = new URLSearchParams(search || '');
  const viewParam = params.get('view');
  const appParam = params.get('app');
  const sceneParam = params.get('scene')?.trim() || undefined;
  const validAppParam = normalizeAppAlias(appParam);
  const isOfflineHash = Boolean(
    hash &&
      (hash.startsWith(offlineHashPrefix) ||
        hash.startsWith('#velum-board=') ||
        hash.startsWith('#calque-board='))
  );
  const cleanHash = hash && hash.startsWith('#') && !isOfflineHash ? hash : undefined;

  const withEditorMeta = (base: ResolvedSuiteRoute): ResolvedSuiteRoute =>
    sceneParam ? { ...base, sceneId: sceneParam } : base;

  const withHashMeta = (base: ResolvedSuiteRoute, overrideHash?: string): ResolvedSuiteRoute => {
    const h = overrideHash || cleanHash;
    return h ? { ...base, hash: h } : base;
  };

  // Preserve direct offline share links, public shares, and autostart test links
  if (
    isOfflineHash ||
    Boolean(params.get('share')) ||
    params.get('autostart') === '1'
  ) {
    return withEditorMeta({
      view: 'editor',
      workspaceLens: validAppParam || 'all',
      subApp: validAppParam,
    });
  }

  // Dedicated landing page routes for all 8 Calque flagship apps
  const landingPathApp = normalizeAppAlias(cleanPath.slice(1));
  if (landingPathApp && !cleanPath.slice(1).includes('/')) {
    return withHashMeta({
      view: subAppToProductView(landingPathApp),
      workspaceLens: landingPathApp,
      subApp: landingPathApp,
    });
  }

  if (
    cleanPath === '/workspace' ||
    cleanPath === '/app/workspace' ||
    cleanPath === '/dashboard' ||
    cleanPath === '/boards' ||
    cleanPath === '/files'
  ) {
    return withHashMeta({
      view: 'workspace',
      workspaceLens: validAppParam || 'all',
      subApp: validAppParam,
    });
  }
  if (cleanPath === '/pricing') {
    return withHashMeta({ view: 'pricing', workspaceLens: 'all' });
  }
  if (cleanPath === '/security') {
    return withHashMeta({ view: 'pricing', workspaceLens: 'all' }, '#security');
  }
  if (cleanPath === '/roadmap' || cleanPath === '/releases' || cleanPath === '/changelog') {
    return withHashMeta({ view: 'roadmap', workspaceLens: 'all' });
  }
  if (cleanPath === '/app') {
    return withEditorMeta({
      view: 'editor',
      workspaceLens: validAppParam || 'all',
      subApp: validAppParam,
    });
  }
  if (cleanPath.startsWith('/deck-live/')) {
    const rawTrimmed = (pathname || '/').replace(/\/+$/, '');
    const id = rawTrimmed.slice('/deck-live/'.length).split('/')[0];
    if (id) {
      return withHashMeta({
        view: 'deck-live',
        workspaceLens: 'deck',
        subApp: 'deck',
        resourceId: id,
      });
    }
  }
  if (cleanPath.startsWith('/room/')) {
    const rawTrimmed = (pathname || '/').replace(/\/+$/, '');
    const id = rawTrimmed.slice('/room/'.length).split('/')[0];
    if (id) {
      return withHashMeta({
        view: 'review-room',
        workspaceLens: 'deck',
        subApp: 'deck',
        resourceId: id,
      });
    }
  }
  if (cleanPath.startsWith('/embed/')) {
    const rawTrimmed = (pathname || '/').replace(/\/+$/, '');
    const id = rawTrimmed.slice('/embed/'.length).split('/')[0];
    if (id) {
      return withHashMeta({
        view: 'embed',
        workspaceLens: 'all',
        sceneId: id,
      });
    }
  }
  if (cleanPath.startsWith('/app/')) {
    const slug = cleanPath.slice('/app/'.length);
    const editorApp = normalizeAppAlias(slug);
    if (editorApp) {
      return withEditorMeta({
        view: 'editor',
        workspaceLens: editorApp,
        subApp: editorApp,
      });
    }
  }

  // Backward-compatible query params on root path
  if (viewParam === 'editor') {
    return withEditorMeta({ view: 'editor', workspaceLens: validAppParam || 'all', subApp: validAppParam });
  }
  if (viewParam === 'workspace') {
    return withHashMeta({ view: 'workspace', workspaceLens: validAppParam || 'all', subApp: validAppParam });
  }
  const viewApp = normalizeAppAlias(viewParam);
  if (viewApp) {
    return withHashMeta({
      view: subAppToProductView(viewApp),
      workspaceLens: viewApp,
      subApp: viewApp,
    });
  }
  if (viewParam === 'pricing') {
    return withHashMeta({ view: 'pricing', workspaceLens: 'all' });
  }
  if (viewParam === 'roadmap' || viewParam === 'releases') {
    return withHashMeta({ view: 'roadmap', workspaceLens: 'all' });
  }
  if (viewParam === 'home') {
    return withHashMeta({ view: 'home', workspaceLens: 'all' });
  }
  if (validAppParam) {
    return withEditorMeta({ view: 'editor', workspaceLens: validAppParam, subApp: validAppParam });
  }

  if (cleanPath === '/' || cleanPath === '/home') {
    return withHashMeta({ view: 'home', workspaceLens: 'all' });
  }

  // Unknown path safely resolves to Home and marks isFallback so the SPA can canonicalize URL
  return { view: 'home', workspaceLens: 'all', isFallback: true };
}

export function buildUrlForRoute(
  view: SuiteAppView,
  options?: {
    workspaceLens?: WorkspaceProductLens;
    subApp?: SubAppId;
    sceneId?: string;
    resourceId?: string;
    hash?: string;
  }
): string {
  const hashSuffix = options?.hash
    ? options.hash.startsWith('#')
      ? options.hash
      : `#${options.hash}`
    : '';

  switch (view) {
    case 'home':
      return `/${hashSuffix}`;
    case 'product-sketch':
      return `/sketch${hashSuffix}`;
    case 'product-workshop':
      return `/workshop${hashSuffix}`;
    case 'product-architect':
      return `/architect${hashSuffix}`;
    case 'product-plan':
      return `/plan${hashSuffix}`;
    case 'product-frame':
      return `/frame${hashSuffix}`;
    case 'product-flow':
      return `/flow${hashSuffix}`;
    case 'product-atlas':
      return `/atlas${hashSuffix}`;
    case 'product-deck':
      return `/deck${hashSuffix}`;
    case 'pricing':
      return `/pricing${hashSuffix}`;
    case 'roadmap':
      return `/roadmap${hashSuffix}`;
    case 'workspace': {
      const lens = options?.workspaceLens;
      return `${lens && lens !== 'all' ? `/workspace?app=${lens}` : '/workspace'}${hashSuffix}`;
    }
    case 'editor': {
      const app = options?.subApp || 'sketch';
      const sceneQuery = options?.sceneId
        ? `?scene=${encodeURIComponent(options.sceneId)}`
        : '';
      return `/app/${app}${sceneQuery}`;
    }
    case 'deck-live': {
      const id = options?.resourceId || 'live';
      return `/deck-live/${encodeURIComponent(id)}${hashSuffix}`;
    }
    case 'review-room': {
      const id = options?.resourceId || 'room';
      return `/room/${encodeURIComponent(id)}${hashSuffix}`;
    }
    case 'embed': {
      const id = options?.sceneId || options?.resourceId || 'scene';
      return `/embed/${encodeURIComponent(id)}${hashSuffix}`;
    }
    default:
      return '/';
  }
}
