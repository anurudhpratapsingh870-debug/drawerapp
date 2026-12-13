import { SubAppId } from '../types/excalidraw';

export type SuiteAppView =
  | 'home'
  | 'product-sketch'
  | 'product-workshop'
  | 'product-architect'
  | 'pricing'
  | 'roadmap'
  | 'workspace'
  | 'editor';

export type WorkspaceProductLens = 'all' | SubAppId;

export interface ResolvedSuiteRoute {
  view: SuiteAppView;
  workspaceLens: WorkspaceProductLens;
  subApp?: SubAppId;
}

const VALID_SUB_APPS: readonly SubAppId[] = ['sketch', 'workshop', 'architect'];

export function isValidSubApp(value: string | null | undefined): value is SubAppId {
  return typeof value === 'string' && (VALID_SUB_APPS as readonly string[]).includes(value);
}

export function productViewToSubApp(view: SuiteAppView): SubAppId | null {
  if (view === 'product-sketch') return 'sketch';
  if (view === 'product-workshop') return 'workshop';
  if (view === 'product-architect') return 'architect';
  return null;
}

export function subAppToProductView(app: SubAppId): SuiteAppView {
  if (app === 'sketch') return 'product-sketch';
  if (app === 'workshop') return 'product-workshop';
  return 'product-architect';
}

export function isProductLandingView(view: SuiteAppView): boolean {
  return (
    view === 'product-sketch' ||
    view === 'product-workshop' ||
    view === 'product-architect'
  );
}

export function resolveRouteFromLocation(
  pathname: string,
  search: string,
  hash: string,
  offlineHashPrefix = '#velum-board='
): ResolvedSuiteRoute {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');
  const viewParam = params.get('view');
  const appParam = params.get('app');
  const validAppParam = isValidSubApp(appParam) ? appParam : undefined;

  // Preserve direct offline share links, public shares, and autostart test links
  if (
    (hash && hash.startsWith(offlineHashPrefix)) ||
    Boolean(params.get('share')) ||
    params.get('autostart') === '1'
  ) {
    return {
      view: 'editor',
      workspaceLens: validAppParam || 'all',
      subApp: validAppParam,
    };
  }

  // Clean path routes first
  if (cleanPath === '/sketch') {
    return { view: 'product-sketch', workspaceLens: 'sketch', subApp: 'sketch' };
  }
  if (cleanPath === '/workshop') {
    return { view: 'product-workshop', workspaceLens: 'workshop', subApp: 'workshop' };
  }
  if (cleanPath === '/architect') {
    return { view: 'product-architect', workspaceLens: 'architect', subApp: 'architect' };
  }
  if (cleanPath === '/workspace' || cleanPath === '/app/workspace') {
    return {
      view: 'workspace',
      workspaceLens: validAppParam || 'all',
      subApp: validAppParam,
    };
  }
  if (cleanPath === '/pricing') {
    return { view: 'pricing', workspaceLens: 'all' };
  }
  if (cleanPath === '/roadmap') {
    return { view: 'roadmap', workspaceLens: 'all' };
  }
  if (cleanPath === '/app/sketch') {
    return { view: 'editor', workspaceLens: 'sketch', subApp: 'sketch' };
  }
  if (cleanPath === '/app/workshop') {
    return { view: 'editor', workspaceLens: 'workshop', subApp: 'workshop' };
  }
  if (cleanPath === '/app/architect') {
    return { view: 'editor', workspaceLens: 'architect', subApp: 'architect' };
  }

  // Backward-compatible query params on root path
  if (viewParam === 'editor') {
    return { view: 'editor', workspaceLens: validAppParam || 'all', subApp: validAppParam };
  }
  if (viewParam === 'workspace') {
    return { view: 'workspace', workspaceLens: validAppParam || 'all', subApp: validAppParam };
  }
  if (viewParam === 'sketch') {
    return { view: 'product-sketch', workspaceLens: 'sketch', subApp: 'sketch' };
  }
  if (viewParam === 'workshop') {
    return { view: 'product-workshop', workspaceLens: 'workshop', subApp: 'workshop' };
  }
  if (viewParam === 'architect') {
    return { view: 'product-architect', workspaceLens: 'architect', subApp: 'architect' };
  }
  if (viewParam === 'pricing') {
    return { view: 'pricing', workspaceLens: 'all' };
  }
  if (viewParam === 'roadmap') {
    return { view: 'roadmap', workspaceLens: 'all' };
  }
  if (viewParam === 'home') {
    return { view: 'home', workspaceLens: 'all' };
  }
  if (validAppParam) {
    return { view: 'editor', workspaceLens: validAppParam, subApp: validAppParam };
  }

  // Default root URL opens the flagship Velum Suite landing page
  return { view: 'home', workspaceLens: 'all' };
}

export function buildUrlForRoute(
  view: SuiteAppView,
  options?: {
    workspaceLens?: WorkspaceProductLens;
    subApp?: SubAppId;
  }
): string {
  switch (view) {
    case 'home':
      return '/';
    case 'product-sketch':
      return '/sketch';
    case 'product-workshop':
      return '/workshop';
    case 'product-architect':
      return '/architect';
    case 'pricing':
      return '/pricing';
    case 'roadmap':
      return '/roadmap';
    case 'workspace': {
      const lens = options?.workspaceLens;
      return lens && lens !== 'all' ? `/workspace?app=${lens}` : '/workspace';
    }
    case 'editor': {
      const app = options?.subApp;
      return app ? `/app/${app}` : '/app/sketch';
    }
    default:
      return '/';
  }
}
